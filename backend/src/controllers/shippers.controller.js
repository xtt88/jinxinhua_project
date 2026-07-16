const { success } = require("../utils/response");
const shipperModel = require("../models/shipper.model");

/**
 * 支持的快递公司列表（下拉框：显示 name，提交 code）
 * 优先读 shippers 表，空表/无表时回退常量
 */
async function getList(_req, res, next) {
  try {
    const list = await shipperModel.findActiveList();
    success(res, list);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getList,
};
