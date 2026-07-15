const { getPool } = require("../config/database");

const LIST_FIELDS =
  "id, user_id, name, phone, province, city, district, detail, is_default, created_at, updated_at";

function formatAddressRow(row) {
  if (!row) {
    return null;
  }
  return {
    ...row,
    is_default: Boolean(row.is_default),
  };
}

/**
 * 查询用户地址列表（按 updated_at 倒序）
 * @param {number} userId
 */
async function findByUserId(userId) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${LIST_FIELDS}
     FROM addresses
     WHERE user_id = ?
     ORDER BY updated_at DESC, id DESC`,
    [userId]
  );
  return rows.map(formatAddressRow);
}

/**
 * 统计用户地址数量
 * @param {number} userId
 */
async function countByUserId(userId) {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT COUNT(*) AS total FROM addresses WHERE user_id = ?",
    [userId]
  );
  return Number(rows[0]?.total || 0);
}

async function findById(id) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${LIST_FIELDS} FROM addresses WHERE id = ? LIMIT 1`,
    [id]
  );
  return formatAddressRow(rows[0] || null);
}

/**
 * 按地址 ID + 用户 ID 查询（用于归属校验）
 * @param {number} id
 * @param {number} userId
 */
async function findByIdAndUserId(id, userId) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ${LIST_FIELDS}
     FROM addresses
     WHERE id = ? AND user_id = ?
     LIMIT 1`,
    [id, userId]
  );
  return formatAddressRow(rows[0] || null);
}

/**
 * 将该用户下所有地址设为非默认
 * @param {import('mysql2/promise').PoolConnection} conn
 * @param {number} userId
 */
async function clearDefaultByUserId(conn, userId) {
  await conn.query(
    "UPDATE addresses SET is_default = 0 WHERE user_id = ? AND is_default = 1",
    [userId]
  );
}

/**
 * 新增地址（含默认地址互斥逻辑，事务）
 * @param {object} params
 * @param {number} params.user_id
 * @param {string} params.name
 * @param {string} params.phone
 * @param {string} params.province
 * @param {string} params.city
 * @param {string} params.district
 * @param {string} params.detail
 * @param {boolean} params.is_default
 */
async function createAddress({
  user_id,
  name,
  phone,
  province,
  city,
  district,
  detail,
  is_default,
}) {
  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    if (is_default) {
      await clearDefaultByUserId(conn, user_id);
    }

    const [result] = await conn.query(
      `INSERT INTO addresses
         (user_id, name, phone, province, city, district, detail, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user_id,
        name,
        phone,
        province,
        city,
        district,
        detail,
        is_default ? 1 : 0,
      ]
    );

    await conn.commit();
    return findById(result.insertId);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * 更新地址（事务；含归属校验与默认地址互斥）
 * @param {number} id
 * @param {number} userId
 * @param {object} params
 * @param {string} params.name
 * @param {string} params.phone
 * @param {string} params.province
 * @param {string} params.city
 * @param {string} params.district
 * @param {string} params.detail
 * @param {boolean} params.is_default
 * @returns {Promise<object|null>} 更新后的地址；不属于该用户时返回 null
 */
async function updateAddress(
  id,
  userId,
  { name, phone, province, city, district, detail, is_default }
) {
  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT ${LIST_FIELDS}
       FROM addresses
       WHERE id = ? AND user_id = ?
       LIMIT 1
       FOR UPDATE`,
      [id, userId]
    );
    if (!rows[0]) {
      await conn.rollback();
      return null;
    }

    if (is_default) {
      await clearDefaultByUserId(conn, userId);
    }

    await conn.query(
      `UPDATE addresses
       SET name = ?, phone = ?, province = ?, city = ?, district = ?,
           detail = ?, is_default = ?
       WHERE id = ? AND user_id = ?`,
      [
        name,
        phone,
        province,
        city,
        district,
        detail,
        is_default ? 1 : 0,
        id,
        userId,
      ]
    );

    await conn.commit();
    return findById(id);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * 将指定地址设为默认（事务：先清空该用户其他默认，再设置目标地址）
 * @param {number} id 地址 ID
 * @param {number} userId 当前用户 ID
 * @returns {Promise<object|null>} 更新后的地址；地址不属于该用户时返回 null
 */
async function setDefaultAddress(id, userId) {
  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT ${LIST_FIELDS}
       FROM addresses
       WHERE id = ? AND user_id = ?
       LIMIT 1
       FOR UPDATE`,
      [id, userId]
    );
    const existing = rows[0];
    if (!existing) {
      await conn.rollback();
      return null;
    }

    // 已是默认则无需改动，直接返回
    if (Number(existing.is_default) === 1) {
      await conn.commit();
      return formatAddressRow(existing);
    }

    await clearDefaultByUserId(conn, userId);
    await conn.query(
      "UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?",
      [id, userId]
    );

    await conn.commit();
    return findById(id);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  findByUserId,
  countByUserId,
  findById,
  findByIdAndUserId,
  createAddress,
  updateAddress,
  setDefaultAddress,
};
