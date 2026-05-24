const { getPool } = require("../config/database");

async function findByOpenid(openid) {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT id, openid FROM users WHERE openid = ? LIMIT 1",
    [openid]
  );
  return rows[0] || null;
}

async function createByOpenid(openid) {
  const pool = getPool();
  const [result] = await pool.query("INSERT INTO users (openid) VALUES (?)", [
    openid,
  ]);
  return { id: result.insertId, openid };
}

/**
 * 按 openid 查找用户；不存在则插入（仅需 openid，username 等由表默认值生成）
 */
async function findOrCreateByOpenid(openid) {
  const existing = await findByOpenid(openid);
  if (existing) {
    return existing;
  }

  try {
    return await createByOpenid(openid);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      const user = await findByOpenid(openid);
      if (user) {
        return user;
      }
    }
    throw err;
  }
}

module.exports = {
  findByOpenid,
  createByOpenid,
  findOrCreateByOpenid,
};
