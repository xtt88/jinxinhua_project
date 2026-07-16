const crypto = require("crypto");
const { getPool } = require("../config/database");

const STAFF_ROLES = ["staff", "admin", "boss"];

/**
 * scrypt 哈希：scrypt$<saltHex>$<hashHex>
 * @param {string} password
 * @returns {string}
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

/**
 * 校验密码：支持 scrypt 哈希与历史明文
 * @param {string} password
 * @param {string} stored
 * @returns {boolean}
 */
function verifyPassword(password, stored) {
  if (!password || !stored) {
    return false;
  }
  const value = String(stored);
  if (value.startsWith("scrypt$")) {
    const parts = value.split("$");
    if (parts.length !== 3) {
      return false;
    }
    const [, salt, expected] = parts;
    const actual = crypto.scryptSync(String(password), salt, 64).toString("hex");
    try {
      return crypto.timingSafeEqual(
        Buffer.from(expected, "hex"),
        Buffer.from(actual, "hex")
      );
    } catch {
      return false;
    }
  }
  // 历史明文兼容（迁移期）
  return value === String(password);
}

/**
 * 按手机号查找员工（staffs 表不存在时返回 null）
 * @param {string} phone
 */
async function findByPhone(phone) {
  const pool = getPool();
  try {
    const [rows] = await pool.query(
      `SELECT id, name, phone, password_hash, role
       FROM staffs
       WHERE phone = ? AND is_active = 1
       LIMIT 1`,
      [phone]
    );
    return rows[0] || null;
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return null;
    }
    throw err;
  }
}

/**
 * 按 id 查找员工
 * @param {number} id
 */
async function findById(id) {
  if (!id) {
    return null;
  }
  const pool = getPool();
  try {
    const [rows] = await pool.query(
      `SELECT id, name, phone, role, is_active, last_login_at
       FROM staffs
       WHERE id = ? AND is_active = 1
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return null;
    }
    throw err;
  }
}

/**
 * 更新最后登录时间
 * @param {number} id
 */
async function updateLastLoginAt(id) {
  if (!id) {
    return;
  }
  const pool = getPool();
  try {
    await pool.query("UPDATE staffs SET last_login_at = NOW() WHERE id = ?", [id]);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return;
    }
    throw err;
  }
}

/**
 * 校验员工手机号密码
 * 优先查 staffs 表；若无表或未命中，回退到 .env 中的 ADMIN_PHONE / ADMIN_PASSWORD
 * @param {string} phone
 * @param {string} password
 * @returns {Promise<{ id: number, name: string | null, phone: string, role: string } | null>}
 */
async function verifyCredentials(phone, password) {
  if (!phone || !password) {
    return null;
  }

  const normalizedPhone = phone.trim();
  const row = await findByPhone(normalizedPhone);
  if (row && verifyPassword(password, row.password_hash)) {
    const role = STAFF_ROLES.includes(row.role) ? row.role : "staff";
    return {
      id: row.id,
      name: row.name,
      phone: row.phone,
      role,
    };
  }

  const envPhone =
    process.env.ADMIN_PHONE || process.env.ADMIN_USERNAME;
  const envPass = process.env.ADMIN_PASSWORD;
  const envRole = process.env.ADMIN_ROLE || "admin";
  if (
    envPhone &&
    envPass &&
    normalizedPhone === envPhone.trim() &&
    password === envPass
  ) {
    return {
      id: 0,
      name: null,
      phone: envPhone.trim(),
      role: STAFF_ROLES.includes(envRole) ? envRole : "admin",
    };
  }

  return null;
}

module.exports = {
  findByPhone,
  findById,
  updateLastLoginAt,
  verifyCredentials,
  hashPassword,
  verifyPassword,
  STAFF_ROLES,
};
