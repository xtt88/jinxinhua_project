const { getPool } = require("../config/database");

/**
 * 按用户名查找管理员（admins 表不存在时返回 null）
 * @param {string} username
 */
async function findByUsername(username) {
  const pool = getPool();
  try {
    const [rows] = await pool.query(
      "SELECT id, username, password_hash FROM admins WHERE username = ? AND is_active = 1 LIMIT 1",
      [username]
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
 * 校验管理员账号密码
 * 优先查 admins 表；若无表或未命中，回退到 .env 中的 ADMIN_USERNAME / ADMIN_PASSWORD
 * @param {string} username
 * @param {string} password
 * @returns {Promise<{ id: number, username: string, role: 'admin' } | null>}
 */
async function verifyCredentials(username, password) {
  if (!username || !password) {
    return null;
  }

  const row = await findByUsername(username.trim());
  if (row && row.password_hash === password) {
    return { id: row.id, username: row.username, role: "admin" };
  }

  const envUser = process.env.ADMIN_USERNAME;
  const envPass = process.env.ADMIN_PASSWORD;
  if (
    envUser &&
    envPass &&
    username.trim() === envUser &&
    password === envPass
  ) {
    return { id: 0, username: envUser, role: "admin" };
  }

  return null;
}

module.exports = {
  findByUsername,
  verifyCredentials,
};
