const { getPool } = require("../config/database");
const {
  OrderStatus,
  ORDER_STATUS_VALUES,
  canTransition,
} = require("../constants/orderStatus");
const { ExpressWay } = require("../constants/expressWay");
const {
  SUPPORTED_SHIPPERS,
  isSupportedShipper,
  requiresCustomerName,
  normalizeShipperCode,
} = require("../constants/shipperCode");
const shipperModel = require("./shipper.model");
const { ErrorCode } = require("../constants/errorCode");
const skuModel = require("./sku.model");
const cartModel = require("./cart.model");
const productModel = require("./product.model");

/** 金额按「分」整数运算，避免浮点误差 */
function toCents(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return 0;
  }
  return Math.round(n);
}

/** C 端可见字段（不含 B 端履约字段 shipper_code / customer_name） */
const CLIENT_ORDER_SELECT_FIELDS = `
  id, order_no, user_id, address_id, address_snap, total_amount,
  freight, pay_amount, status, express_way, tracking_no,
  ship_time, pay_time, wx_pay_no, remark,
  created_at, updated_at
`;

/** B 端 / 内部履约完整字段（含 shipper_code、customer_name） */
const ORDER_SELECT_FIELDS = `
  id, order_no, user_id, address_id, address_snap, total_amount,
  freight, pay_amount, status, express_way, tracking_no, shipper_code,
  customer_name, ship_time, pay_time, wx_pay_no, remark,
  created_at, updated_at
`;

function selectFields({ forClient = false } = {}) {
  return forClient ? CLIENT_ORDER_SELECT_FIELDS : ORDER_SELECT_FIELDS;
}

function parseJsonField(value, fallback) {
  if (value == null) {
    return fallback;
  }
  if (typeof value === "object") {
    return value;
  }
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function formatOrderRow(row) {
  if (!row) {
    return null;
  }
  return {
    ...row,
    address_snap: parseJsonField(row.address_snap, null),
  };
}

function createModelError(message, code, httpStatus = 400) {
  const err = new Error(message);
  err.status = httpStatus;
  err.code = code;
  return err;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidDateString(value) {
  if (!isNonEmptyString(value)) {
    return false;
  }
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return false;
  }
  const [year, month, day] = trimmed.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function hasCourierOnlyFields(payload) {
  return (
    payload.shipper_code !== undefined ||
    payload.express_company !== undefined ||
    payload.tracking_no !== undefined ||
    payload.customer_name !== undefined
  );
}

/**
 * 解析快递公司编码：优先 shipper_code，兼容旧字段 express_company（编码或名称）
 * 下单/支付阶段不要求该字段；仅发货时解析。
 */
function resolveShipperCode(payload = {}) {
  const raw = String(
    payload.shipper_code || payload.express_company || ""
  ).trim();
  if (!raw) {
    return "";
  }
  if (isSupportedShipper(raw)) {
    return normalizeShipperCode(raw);
  }
  const byName = SUPPORTED_SHIPPERS.find(
    (s) => s.name === raw || s.name.includes(raw) || raw.includes(s.name)
  );
  return byName ? byName.code : normalizeShipperCode(raw);
}

function hasSelfOnlyFields(payload) {
  return payload.ship_time !== undefined;
}

/**
 * 解析发货请求中的配送方式（必填，仅允许 0 / 1）
 * @param {object} payload
 * @returns {number}
 */
function resolveShipExpressWay(payload) {
  if (payload.express_way === undefined || payload.express_way === null) {
    throw createModelError("配送方式无效", ErrorCode.ORDER_SHIP_PARAMS_INVALID);
  }
  const way = Number(payload.express_way);
  if (way !== ExpressWay.COURIER && way !== ExpressWay.SELF) {
    throw createModelError("配送方式无效", ErrorCode.ORDER_SHIP_PARAMS_INVALID);
  }
  return way;
}

function generateOrderNo() {
  const now = Date.now();
  const rand = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `JX${now}${rand}`;
}

async function findById(id, options = {}) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${selectFields(options)} FROM orders WHERE id = ? LIMIT 1`,
    [id]
  );
  return formatOrderRow(rows[0] || null);
}

async function findByOrderNo(orderNo, options = {}) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${selectFields(options)} FROM orders WHERE order_no = ? LIMIT 1`,
    [orderNo]
  );
  return formatOrderRow(rows[0] || null);
}

async function findItemsByOrderId(orderId, conn) {
  const db = conn || getPool();
  const [rows] = await db.query(
    `SELECT id, order_id, product_id, product_snap, quantity, unit_price, subtotal
     FROM order_items WHERE order_id = ? ORDER BY id ASC`,
    [orderId]
  );
  return rows.map((row) => ({
    ...row,
    product_snap: parseJsonField(row.product_snap, null),
  }));
}

function resolveItemSkuId(item) {
  if (!item) {
    return null;
  }
  const fromSnap = item.product_snap?.sku_id;
  if (fromSnap != null && Number(fromSnap) > 0) {
    return Number(fromSnap);
  }
  return null;
}

/**
 * 订单详情：主表 + 子表（固定 2 次查询，避免 N+1 / 宽 JOIN 笛卡尔展开）
 * 物流不在此层查询，由 order.service 按 status 按需加载
 *
 * @param {number} id
 * @param {{ forClient?: boolean }} [options] forClient=true 时不查履约字段
 */
async function findDetailById(id, options = {}) {
  const order = await findById(id, options);
  if (!order) {
    return null;
  }
  const items = await findItemsByOrderId(id);
  return { ...order, items };
}

function parseStatusList(status) {
  if (status === undefined || status === null || status === "") {
    return [];
  }
  const parts = Array.isArray(status) ? status : String(status).split(",");
  return [
    ...new Set(
      parts
        .map((item) => String(item).trim())
        .filter((item) => ORDER_STATUS_VALUES.includes(item))
    ),
  ];
}

/**
 * C 端列表：仅分页查 orders 主表；可选二次 IN 查询挂载 items 摘要（非 JOIN）
 */
async function findByUserId(
  userId,
  { page = 1, pageSize = 20, status, keyword, includeItems = true } = {}
) {
  const pool = getPool();
  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
  const offset = (safePage - 1) * safePageSize;

  const conditions = ["user_id = ?"];
  const params = [userId];

  const statuses = parseStatusList(status);
  if (statuses.length === 1) {
    conditions.push("status = ?");
    params.push(statuses[0]);
  } else if (statuses.length > 1) {
    conditions.push(`status IN (${statuses.map(() => "?").join(",")})`);
    params.push(...statuses);
  }

  const kw = keyword != null ? String(keyword).trim() : "";
  if (kw) {
    conditions.push("order_no LIKE ?");
    params.push(`%${kw}%`);
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM orders ${whereClause}`,
    params
  );
  const total = Number(countRows[0].total);

  const [rows] = await pool.query(
    `SELECT id, order_no, user_id, total_amount, pay_amount, status, express_way,
            tracking_no, ship_time, pay_time, created_at, updated_at
     FROM orders ${whereClause}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...params, safePageSize, offset]
  );

  if (!includeItems || rows.length === 0) {
    return {
      list: rows.map((row) => ({ ...row, items: [] })),
      total,
      page: safePage,
      pageSize: safePageSize,
    };
  }

  // 二次批量查询挂载明细（故意不用 JOIN，避免列表页复杂联表）
  const orderIds = rows.map((row) => row.id);
  const [itemRows] = await pool.query(
    `SELECT id, order_id, product_id, product_snap, quantity, unit_price, subtotal
     FROM order_items
     WHERE order_id IN (${orderIds.map(() => "?").join(",")})
     ORDER BY id ASC`,
    orderIds
  );

  const itemsByOrderId = {};
  for (const row of itemRows) {
    if (!itemsByOrderId[row.order_id]) {
      itemsByOrderId[row.order_id] = [];
    }
    itemsByOrderId[row.order_id].push({
      id: row.id,
      order_id: row.order_id,
      product_id: row.product_id,
      product_snap: parseJsonField(row.product_snap, null),
      quantity: row.quantity,
      unit_price: row.unit_price,
      subtotal: row.subtotal,
    });
  }

  const list = rows.map((row) => ({
    ...row,
    items: itemsByOrderId[row.id] || [],
  }));

  return { list, total, page: safePage, pageSize: safePageSize };
}

/** B 端列表：仅主表分页（含履约字段 shipper_code） */
async function findList(query = {}) {
  const pool = getPool();
  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
  const offset = (page - 1) * pageSize;

  const conditions = [];
  const params = [];

  if (query.status !== undefined && query.status !== "") {
    conditions.push("status = ?");
    params.push(String(query.status).trim());
  }

  if (query.order_no) {
    conditions.push("order_no = ?");
    params.push(String(query.order_no).trim());
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM orders ${whereClause}`,
    params
  );
  const total = Number(countRows[0].total);

  const [rows] = await pool.query(
    `SELECT id, order_no, user_id, total_amount, pay_amount, status, express_way,
            tracking_no, shipper_code, customer_name, ship_time, pay_time, wx_pay_no,
            created_at, updated_at
     FROM orders ${whereClause}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return { list: rows, total, page, pageSize };
}

/**
 * 创建订单（事务）
 * 1) 插入 orders（address_snap JSON；shipper_code 等履约字段保持 NULL）
 * 2) 插入 order_items（product_snap JSON）
 * 3) 清理 cart_items
 * 注意：不扣减库存；真实扣减在支付成功 markPaidAndDeductStock
 */
async function createOrder({
  user_id,
  address_id,
  address_snap,
  items,
  remark,
  express_way,
}) {
  if (!address_snap || typeof address_snap !== "object") {
    throw createModelError(
      "address_snap 必须为地址快照对象",
      ErrorCode.PARAM_INVALID
    );
  }

  const pool = getPool();
  const conn = await pool.getConnection();
  const orderNo = generateOrderNo();

  let totalAmount = 0;
  for (const item of items) {
    totalAmount += toCents(item.subtotal);
  }
  const freight = 0;
  // 当前无独立优惠字段：售价即 SKU/商品单价，pay_amount = total_amount + freight
  const payAmount = totalAmount + freight;

  try {
    await conn.beginTransaction();

    const [orderResult] = await conn.query(
      `INSERT INTO orders
         (order_no, user_id, address_id, address_snap, total_amount, freight,
          pay_amount, status, express_way, remark)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNo,
        user_id,
        address_id,
        JSON.stringify(address_snap),
        totalAmount,
        freight,
        payAmount,
        OrderStatus.PENDING_PAY,
        express_way,
        remark ?? null,
      ]
    );
    const orderId = orderResult.insertId;

    for (const item of items) {
      await conn.query(
        `INSERT INTO order_items
           (order_id, product_id, product_snap, quantity, unit_price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          item.product_id,
          JSON.stringify(item.product_snap),
          item.quantity,
          toCents(item.unit_price),
          toCents(item.subtotal),
        ]
      );
    }

    await cartModel.deleteByUserAndProductIds(
      conn,
      user_id,
      items.map((item) => item.product_id)
    );

    await conn.commit();
    // C 端下单回包不查 shipper_code / customer_name（发货前均为 NULL）
    return findDetailById(orderId, { forClient: true });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * 支付成功：事务内扣减 skus.stock、累加 products.sales_count，并更新订单为待发货
 * @returns {Promise<{ duplicate: boolean, order: object|null }>}
 */
async function markPaidAndDeductStock(orderId, extra = {}) {
  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT id, status FROM orders WHERE id = ? LIMIT 1 FOR UPDATE`,
      [orderId]
    );
    const existing = rows[0];
    if (!existing) {
      throw createModelError("订单不存在", ErrorCode.ORDER_NOT_FOUND, 404);
    }

    if (existing.status !== OrderStatus.PENDING_PAY) {
      await conn.commit();
      return {
        duplicate: existing.status === OrderStatus.PENDING_SHIP,
        order: await findById(orderId, { forClient: true }),
      };
    }

    const items = await findItemsByOrderId(orderId, conn);
    for (const item of items) {
      const skuId = resolveItemSkuId(item);
      if (!skuId) {
        continue;
      }
      const ok = await skuModel.deductStockWithConn(
        conn,
        skuId,
        item.quantity
      );
      if (!ok) {
        throw createModelError(
          "库存不足，支付扣减失败",
          ErrorCode.ORDER_STOCK_INSUFFICIENT
        );
      }
      await productModel.incrementSalesCountWithConn(
        conn,
        item.product_id,
        item.quantity
      );
    }

    await conn.query(
      `UPDATE orders
       SET status = ?, wx_pay_no = ?, pay_time = ?
       WHERE id = ? AND status = ?`,
      [
        OrderStatus.PENDING_SHIP,
        extra.wx_pay_no ?? null,
        extra.pay_time ?? new Date(),
        orderId,
        OrderStatus.PENDING_PAY,
      ]
    );

    await conn.commit();
    return {
      duplicate: false,
      order: await findById(orderId, { forClient: true }),
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function updateStatus(id, toStatus, extra = {}) {
  // C 端取消/支付回调不依赖 B 端履约字段
  const existing = await findById(id, { forClient: true });
  if (!existing) {
    return null;
  }

  if (!canTransition(existing.status, toStatus)) {
    throw createModelError(
      "订单状态不允许此流转",
      ErrorCode.ORDER_STATUS_TRANSITION
    );
  }

  const pool = getPool();
  const fields = ["status = ?"];
  const params = [toStatus];

  if (extra.wx_pay_no !== undefined) {
    fields.push("wx_pay_no = ?");
    params.push(extra.wx_pay_no);
  }
  if (extra.pay_time !== undefined) {
    fields.push("pay_time = ?");
    params.push(extra.pay_time);
  }

  params.push(id);
  await pool.query(
    `UPDATE orders SET ${fields.join(", ")} WHERE id = ?`,
    params
  );

  return findById(id, { forClient: true });
}

/**
 * B 端发货 / 排期配送（事务）
 * - 配送方式由请求 body.express_way 指定（非订单创建时的旧值）
 * - 更新 orders：status → pending_receive；写入 express_way 及对应履约字段
 * - 快递：同步镜像写入 order_logistics_tracks（logistic_code / shipper_code）
 */
async function shipOrder(id, payload = {}) {
  const existing = await findById(id);
  if (!existing) {
    return null;
  }

  if (existing.status !== OrderStatus.PENDING_SHIP) {
    throw createModelError("仅待发货订单可发货", ErrorCode.ORDER_SHIP_INVALID);
  }

  const expressWay = resolveShipExpressWay(payload);

  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    if (expressWay === ExpressWay.COURIER) {
      if (hasSelfOnlyFields(payload)) {
        throw createModelError(
          "快递发货订单无需填写 ship_time",
          ErrorCode.ORDER_SHIP_PARAMS_INVALID
        );
      }

      const shipperCode = resolveShipperCode(payload);
      const trackingNo = String(payload.tracking_no || "").trim();
      const customerName =
        payload.customer_name !== undefined && payload.customer_name !== null
          ? String(payload.customer_name).trim()
          : "";

      if (!shipperCode || !trackingNo) {
        throw createModelError(
          "发货时 shipper_code 与 tracking_no 为必填项",
          ErrorCode.ORDER_SHIP_PARAMS_INVALID
        );
      }

      const activeShippers = await shipperModel.findActiveList();
      const shipper = activeShippers.find(
        (s) => s.code === normalizeShipperCode(shipperCode)
      );
      if (!shipper && !isSupportedShipper(shipperCode)) {
        throw createModelError(
          "不支持的快递公司编码",
          ErrorCode.ORDER_SHIP_PARAMS_INVALID
        );
      }

      const needCustomerName = shipper
        ? Boolean(shipper.requireCustomerName)
        : requiresCustomerName(shipperCode);
      if (needCustomerName && !customerName) {
        throw createModelError(
          "该快递公司需填写寄件人尾号",
          ErrorCode.ORDER_SHIPPER_NAME_REQUIRED
        );
      }

      await conn.query(
        `UPDATE orders
         SET status = ?,
             express_way = ?,
             shipper_code = ?,
             tracking_no = ?,
             customer_name = ?,
             ship_time = NULL
         WHERE id = ?`,
        [
          OrderStatus.PENDING_RECEIVE,
          ExpressWay.COURIER,
          shipperCode,
          trackingNo,
          customerName || null,
          id,
        ]
      );

      const [trackRows] = await conn.query(
        `SELECT id FROM order_logistics_tracks WHERE order_no = ? LIMIT 1`,
        [existing.order_no]
      );

      if (trackRows.length > 0) {
        await conn.query(
          `UPDATE order_logistics_tracks
           SET logistic_code = ?, shipper_code = ?, state = 0,
               is_subscribed = 0, error_message = NULL
           WHERE order_no = ?`,
          [trackingNo, shipperCode, existing.order_no]
        );
      } else {
        await conn.query(
          `INSERT INTO order_logistics_tracks
             (order_no, logistic_code, shipper_code, state, is_subscribed)
           VALUES (?, ?, ?, 0, 0)`,
          [existing.order_no, trackingNo, shipperCode]
        );
      }
    } else if (expressWay === ExpressWay.SELF) {
      if (hasCourierOnlyFields(payload)) {
        throw createModelError(
          "自行配送订单无需填写快递信息",
          ErrorCode.ORDER_SHIP_PARAMS_INVALID
        );
      }

      let shipTime = null;
      const rawShipTime = payload.ship_time;
      if (
        rawShipTime !== undefined &&
        rawShipTime !== null &&
        String(rawShipTime).trim() !== ""
      ) {
        const trimmed = String(rawShipTime).trim();
        if (!isValidDateString(trimmed)) {
          throw createModelError(
            "ship_time 格式须为 YYYY-MM-DD",
            ErrorCode.ORDER_SHIP_PARAMS_INVALID
          );
        }
        shipTime = trimmed;
      }

      await conn.query(
        `UPDATE orders
         SET status = ?,
             express_way = ?,
             ship_time = ?,
             shipper_code = NULL,
             tracking_no = NULL,
             customer_name = NULL
         WHERE id = ?`,
        [OrderStatus.PENDING_RECEIVE, ExpressWay.SELF, shipTime, id]
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return findById(id);
}

/**
 * B 端填写 / 修改自行配送排期时间
 * - 仅 express_way=1 且 status=pending_receive
 */
async function updateShipTime(id, payload = {}) {
  const existing = await findById(id);
  if (!existing) {
    return null;
  }

  if (existing.express_way !== ExpressWay.SELF) {
    throw createModelError(
      "该订单非自行配送，无法填写排期时间",
      ErrorCode.ORDER_CONFIRM_NOT_SELF
    );
  }

  if (existing.status !== OrderStatus.PENDING_RECEIVE) {
    throw createModelError(
      "仅待收货订单可填写或修改排期时间",
      ErrorCode.ORDER_SHIP_TIME_STATUS_INVALID
    );
  }

  const shipTime = String(payload.ship_time || "").trim();
  if (!isValidDateString(shipTime)) {
    throw createModelError(
      "ship_time 为必填项，格式须为 YYYY-MM-DD",
      ErrorCode.ORDER_SHIP_PARAMS_INVALID
    );
  }

  const pool = getPool();
  await pool.query(`UPDATE orders SET ship_time = ? WHERE id = ?`, [
    shipTime,
    id,
  ]);

  return findById(id);
}

/**
 * B 端撤销自行配送发货（pending_receive → pending_ship）
 * - 仅 express_way=1 且 status=pending_receive
 * - 清空履约字段，express_way 置 NULL，便于下次发货重新选择配送方式
 */
async function unshipOrder(id) {
  const existing = await findById(id);
  if (!existing) {
    return null;
  }

  if (existing.express_way !== ExpressWay.SELF) {
    throw createModelError(
      "该订单非自行配送，无法撤销发货",
      ErrorCode.ORDER_CONFIRM_NOT_SELF
    );
  }

  if (existing.status !== OrderStatus.PENDING_RECEIVE) {
    throw createModelError(
      "仅待收货订单可撤销发货",
      ErrorCode.ORDER_UNSHIP_STATUS_INVALID
    );
  }

  const pool = getPool();
  await pool.query(
    `UPDATE orders
     SET status = ?,
         express_way = NULL,
         ship_time = NULL,
         shipper_code = NULL,
         tracking_no = NULL,
         customer_name = NULL
     WHERE id = ?`,
    [OrderStatus.PENDING_SHIP, id]
  );

  return findById(id);
}

async function confirmDelivery(id) {
  const existing = await findById(id);
  if (!existing) {
    return null;
  }

  if (existing.express_way !== ExpressWay.SELF) {
    throw createModelError(
      "该订单为快递发货，无需手动确认",
      ErrorCode.ORDER_CONFIRM_NOT_SELF
    );
  }

  if (!existing.ship_time) {
    throw createModelError(
      "请先完成排期发货",
      ErrorCode.ORDER_SHIP_TIME_REQUIRED
    );
  }

  if (existing.status !== OrderStatus.PENDING_RECEIVE) {
    throw createModelError(
      "仅待收货订单可确认配送完成",
      ErrorCode.ORDER_CONFIRM_STATUS_INVALID
    );
  }

  const pool = getPool();
  await pool.query(`UPDATE orders SET status = ? WHERE id = ?`, [
    OrderStatus.COMPLETED,
    id,
  ]);

  return findById(id);
}

async function completeFromLogistics(id) {
  const pool = getPool();
  const [result] = await pool.query(
    `UPDATE orders SET status = ? WHERE id = ? AND status = ?`,
    [OrderStatus.COMPLETED, id, OrderStatus.PENDING_RECEIVE]
  );

  const order = await findById(id, { forClient: true });
  return {
    completed: result.affectedRows === 1,
    order,
  };
}

module.exports = {
  findById,
  findByOrderNo,
  findItemsByOrderId,
  findDetailById,
  findByUserId,
  findList,
  createOrder,
  markPaidAndDeductStock,
  updateStatus,
  shipOrder,
  updateShipTime,
  unshipOrder,
  confirmDelivery,
  completeFromLogistics,
  generateOrderNo,
  toCents,
};
