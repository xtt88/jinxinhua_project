const { success } = require("../../utils/response");
const productModel = require("../../models/product.model");
const orderModel = require("../../models/order.model");

/**
 * 导出商品列表（JSON，前端可转 Excel）
 */
async function exportProducts(req, res, next) {
  try {
    const data = await productModel.findList({
      ...req.query,
      page: 1,
      pageSize: 10000,
    });
    success(res, data.list);
  } catch (err) {
    next(err);
  }
}

/**
 * 导出订单列表（JSON，前端可转 Excel）
 */
async function exportOrders(req, res, next) {
  try {
    const data = await orderModel.findList({
      ...req.query,
      page: 1,
      pageSize: 10000,
    });
    success(res, data.list);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  exportProducts,
  exportOrders,
};
