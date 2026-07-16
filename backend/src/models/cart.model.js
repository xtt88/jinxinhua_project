const { getPool } = require("../config/database");

/**
 * 查询用户购物车列表
 * @param {number} userId
 */
async function findByUserId(userId) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT c.id, c.user_id, c.product_id, c.quantity, c.created_at, c.updated_at,
            p.brand_name, p.product_name, p.min_price, p.main_images, p.status AS product_status
     FROM cart_items c
     INNER JOIN products p ON p.id = c.product_id
     WHERE c.user_id = ?
     ORDER BY c.id DESC`,
    [userId]
  );
  return rows;
}

/**
 * 查找购物车中某商品项
 * @param {number} userId
 * @param {number} productId
 */
async function findByUserAndProduct(userId, productId) {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT id, user_id, product_id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? LIMIT 1",
    [userId, productId]
  );
  return rows[0] || null;
}

async function findById(id) {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT id, user_id, product_id, quantity FROM cart_items WHERE id = ? LIMIT 1",
    [id]
  );
  return rows[0] || null;
}

/**
 * 加入购物车（已存在则累加数量）
 */
async function addItem({ user_id, product_id, quantity }) {
  const pool = getPool();
  const existing = await findByUserAndProduct(user_id, product_id);
  if (existing) {
    const newQty = existing.quantity + quantity;
    await pool.query(
      "UPDATE cart_items SET quantity = ? WHERE id = ?",
      [newQty, existing.id]
    );
    return findById(existing.id);
  }

  const [result] = await pool.query(
    "INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)",
    [user_id, product_id, quantity]
  );
  return findById(result.insertId);
}

async function updateQuantity(id, quantity) {
  const pool = getPool();
  await pool.query("UPDATE cart_items SET quantity = ? WHERE id = ?", [
    quantity,
    id,
  ]);
  return findById(id);
}

async function deleteById(id) {
  const pool = getPool();
  const [result] = await pool.query("DELETE FROM cart_items WHERE id = ?", [id]);
  return result.affectedRows > 0;
}

/**
 * 事务内清理用户购物车中已下单商品
 * @param {import('mysql2/promise').PoolConnection} conn
 * @param {number} userId
 * @param {number[]} productIds
 */
async function deleteByUserAndProductIds(conn, userId, productIds) {
  const ids = [...new Set((productIds || []).map(Number).filter(Boolean))];
  if (!userId || ids.length === 0) {
    return 0;
  }
  const [result] = await conn.query(
    `DELETE FROM cart_items
     WHERE user_id = ? AND product_id IN (${ids.map(() => "?").join(",")})`,
    [userId, ...ids]
  );
  return result.affectedRows;
}

module.exports = {
  findByUserId,
  findByUserAndProduct,
  findById,
  addItem,
  updateQuantity,
  deleteById,
  deleteByUserAndProductIds,
};
