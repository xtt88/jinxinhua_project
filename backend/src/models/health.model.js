const { getPool } = require("../config/database");

async function pingDatabase() {
  const pool = getPool();
  const [rows] = await pool.query("SELECT 1 AS ok");
  return rows[0];
}

module.exports = {
  pingDatabase,
};
