const { getPool } = require("../config/database");
const { SUPPORTED_SHIPPERS } = require("../constants/shipperCode");

/**
 * 从 DB 读取启用中的快递公司；表不存在或空表时回退常量
 * @returns {Promise<Array<{ code: string, name: string, requireCustomerName: boolean }>>}
 */
async function findActiveList() {
  const pool = getPool();
  try {
    const [rows] = await pool.query(
      `SELECT code, name, require_customer_name
       FROM shippers
       WHERE is_active = 1
       ORDER BY sort_order ASC, code ASC`
    );
    if (!rows.length) {
      return SUPPORTED_SHIPPERS;
    }
    return rows.map((row) => ({
      code: row.code,
      name: row.name,
      requireCustomerName: Number(row.require_customer_name) === 1,
    }));
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return SUPPORTED_SHIPPERS;
    }
    throw err;
  }
}

module.exports = {
  findActiveList,
};
