const { SUPPORTED_SHIPPERS } = require("../constants/shipperCode");
const { success } = require("../utils/response");

/**
 * 支持的快递公司列表（下拉框：显示 name，提交 code）
 */
async function getList(_req, res, next) {
  try {
    success(res, SUPPORTED_SHIPPERS);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getList,
};
