const { getPool } = require("../config/database");
const { canTransition } = require("../constants/orderStatus");
const { ErrorCode } = require("../constants/errorCode");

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
    `SELECT id, order_no, user_id, address_id, address_snap, total_amount,
            freight, pay_amount, status, pay_time, wx_pay_no, remark,
            created_at, updated_at
     FROM orders WHERE id = ? LIMIT 1`,
    [id]
  );
  return formatOrderRow(rows[0] || null);
}

async function findByOrderNo(orderNo) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT id, order_no, user_id, address_id, address_snap, total_amount,
            freight, pay_amount, status, pay_time, wx_pay_no, remark,
            created_at, updated_at
     FROM orders WHERE order_no = ? LIMIT 1`,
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
    `SELECT id, order_no, user_id, total_amount, pay_amount, status,
            pay_time, created_at, updated_at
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
    params.push(Number(query.status));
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
    `SELECT id, order_no, user_id, total_amount, pay_amount, status,
            pay_time, wx_pay_no, created_at, updated_at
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
async function createOrder({ user_id, address_id, address_snap, items, remark }) {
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
         (order_no, user_id, address_id, address_snap, total_amount, freight, pay_amount, status, remark)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        orderNo,
        user_id,
        address_id,
        JSON.stringify(address_snap || null),
        totalAmount,
        freight,
        payAmount,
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
 * 更新订单状态（校验状态机）
 */
async function updateStatus(id, toStatus, extra = {}) {
  const existing = await findById(id);
  if (!existing) {
    return null;
  }

  if (!canTransition(existing.status, toStatus)) {
    const err = new Error("订单状态不允许此流转");
    err.status = 400;
    err.code = ErrorCode.ORDER_STATUS_TRANSITION;
    throw err;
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

module.exports = {
  findById,
  findByOrderNo,
  findItemsByOrderId,
  findByUserId,
  findList,
  createOrder,
  updateStatus,
  generateOrderNo,
};
