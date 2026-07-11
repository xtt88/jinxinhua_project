const { getPool } = require("../config/database");
const { OrderStatus, canTransition } = require("../constants/orderStatus");
const { ExpressWay } = require("../constants/expressWay");
const { isSupportedShipper, requiresCustomerName } = require("../constants/shipperCode");
const { ErrorCode } = require("../constants/errorCode");

const ORDER_SELECT_FIELDS = `
  id, order_no, user_id, address_id, address_snap, total_amount,
  freight, pay_amount, status, express_way, tracking_no, shipper_code,
  customer_name, ship_time, pay_time, wx_pay_no, remark,
  created_at, updated_at
`;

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
    payload.tracking_no !== undefined ||
    payload.customer_name !== undefined
  );
}

function hasSelfOnlyFields(payload) {
  return payload.ship_time !== undefined;
}

/**
 * 生成订单号
 */
function generateOrderNo() {
  const now = Date.now();
  const rand = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");
  return `JX${now}${rand}`;
}

async function findById(id) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${ORDER_SELECT_FIELDS} FROM orders WHERE id = ? LIMIT 1`,
    [id]
  );
  return formatOrderRow(rows[0] || null);
}

async function findByOrderNo(orderNo) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${ORDER_SELECT_FIELDS} FROM orders WHERE order_no = ? LIMIT 1`,
    [orderNo]
  );
  return formatOrderRow(rows[0] || null);
}

async function findItemsByOrderId(orderId) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT id, order_id, product_id, product_snap, quantity, unit_price, subtotal
     FROM order_items WHERE order_id = ?`,
    [orderId]
  );
  return rows.map((row) => ({
    ...row,
    product_snap: parseJsonField(row.product_snap, null),
  }));
}

async function findByUserId(userId, { page = 1, pageSize = 20 } = {}) {
  const pool = getPool();
  const offset = (page - 1) * pageSize;

  const [countRows] = await pool.query(
    "SELECT COUNT(*) AS total FROM orders WHERE user_id = ?",
    [userId]
  );
  const total = Number(countRows[0].total);

  const [rows] = await pool.query(
    `SELECT id, order_no, user_id, total_amount, pay_amount, status, express_way,
            shipper_code, tracking_no, ship_time, pay_time, created_at, updated_at
     FROM orders WHERE user_id = ?
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [userId, pageSize, offset]
  );

  return { list: rows, total, page, pageSize };
}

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
            tracking_no, shipper_code, ship_time, pay_time, wx_pay_no,
            created_at, updated_at
     FROM orders ${whereClause}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return { list: rows, total, page, pageSize };
}

/**
 * 创建订单（含明细，事务）
 */
async function createOrder({
  user_id,
  address_id,
  address_snap,
  items,
  remark,
  express_way,
}) {
  const pool = getPool();
  const conn = await pool.getConnection();
  const orderNo = generateOrderNo();

  let totalAmount = 0;
  for (const item of items) {
    totalAmount += item.subtotal;
  }
  const freight = 0;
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
        JSON.stringify(address_snap || null),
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
          item.unit_price,
          item.subtotal,
        ]
      );
    }

    await conn.commit();
    return findById(orderId);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * 更新订单状态（校验通用状态机，不含发货/确认配送）
 */
async function updateStatus(id, toStatus, extra = {}) {
  const existing = await findById(id);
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

  return findById(id);
}

/**
 * B 端发货 / 排期配送
 * - express_way=0：写入 shipper_code、tracking_no、customer_name(按需)，status → pending_receive
 * - express_way=1：写入 ship_time，status → pending_receive
 *
 * @param {number} id
 * @param {object} payload
 * @param {string} [payload.shipper_code]
 * @param {string} [payload.tracking_no]
 * @param {string} [payload.customer_name]
 * @param {string} [payload.ship_time]  date 格式 YYYY-MM-DD
 */
async function shipOrder(id, payload = {}) {
  const existing = await findById(id);
  if (!existing) {
    return null;
  }

  if (existing.status !== OrderStatus.PENDING_SHIP) {
    throw createModelError("仅待发货订单可发货", ErrorCode.ORDER_SHIP_INVALID);
  }

  const pool = getPool();

  if (existing.express_way === ExpressWay.COURIER) {
    if (hasSelfOnlyFields(payload)) {
      throw createModelError(
        "快递发货订单无需填写 ship_time",
        ErrorCode.ORDER_SHIP_PARAMS_INVALID
      );
    }

    const shipperCode = String(payload.shipper_code || "").trim();
    const trackingNo = String(payload.tracking_no || "").trim();
    const customerName =
      payload.customer_name !== undefined && payload.customer_name !== null
        ? String(payload.customer_name).trim()
        : "";

    if (!shipperCode || !trackingNo) {
      throw createModelError(
        "shipper_code 与 tracking_no 为必填项",
        ErrorCode.ORDER_SHIP_PARAMS_INVALID
      );
    }

    if (!isSupportedShipper(shipperCode)) {
      throw createModelError(
        "不支持的快递公司编码",
        ErrorCode.ORDER_SHIP_PARAMS_INVALID
      );
    }

    if (requiresCustomerName(shipperCode) && !customerName) {
      throw createModelError(
        "该快递公司需填写寄件人手机尾号",
        ErrorCode.ORDER_SHIPPER_NAME_REQUIRED
      );
    }

    await pool.query(
      `UPDATE orders
       SET status = ?,
           shipper_code = ?,
           tracking_no = ?,
           customer_name = ?,
           ship_time = NULL
       WHERE id = ?`,
      [
        OrderStatus.PENDING_RECEIVE,
        shipperCode,
        trackingNo,
        customerName || null,
        id,
      ]
    );
  } else if (existing.express_way === ExpressWay.SELF) {
    if (hasCourierOnlyFields(payload)) {
      throw createModelError(
        "自行配送订单无需填写快递信息",
        ErrorCode.ORDER_SHIP_PARAMS_INVALID
      );
    }

    const shipTime = String(payload.ship_time || "").trim();
    if (!isValidDateString(shipTime)) {
      throw createModelError(
        "ship_time 为必填项，格式须为 YYYY-MM-DD",
        ErrorCode.ORDER_SHIP_PARAMS_INVALID
      );
    }

    await pool.query(
      `UPDATE orders
       SET status = ?,
           ship_time = ?,
           shipper_code = NULL,
           tracking_no = NULL,
           customer_name = NULL
       WHERE id = ?`,
      [OrderStatus.PENDING_RECEIVE, shipTime, id]
    );
  } else {
    throw createModelError(
      "订单配送方式无效",
      ErrorCode.ORDER_SHIP_PARAMS_INVALID
    );
  }

  return findById(id);
}

/**
 * B 端确认自行配送完成（仅 express_way=1）
 * status: pending_receive → completed
 */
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
  await pool.query(
    `UPDATE orders SET status = ? WHERE id = ?`,
    [OrderStatus.COMPLETED, id]
  );

  return findById(id);
}

/**
 * 快递鸟签收回调完成订单（乐观锁：仅 pending_receive 可更新）
 * @param {number} id
 * @returns {Promise<{ completed: boolean, order: object|null }>}
 */
async function completeFromLogistics(id) {
  const pool = getPool();
  const [result] = await pool.query(
    `UPDATE orders SET status = ? WHERE id = ? AND status = ?`,
    [OrderStatus.COMPLETED, id, OrderStatus.PENDING_RECEIVE]
  );

  const order = await findById(id);
  return {
    completed: result.affectedRows === 1,
    order,
  };
}

module.exports = {
  findById,
  findByOrderNo,
  findItemsByOrderId,
  findByUserId,
  findList,
  createOrder,
  updateStatus,
  shipOrder,
  confirmDelivery,
  completeFromLogistics,
  generateOrderNo,
};
