const orderModel = require("../models/order.model");
const { OrderStatus } = require("../constants/orderStatus");

/**
 * 处理微信支付回调（需验证签名，此处为骨架，接入时补充验签逻辑）
 * 支付成功：pending_pay → pending_ship，并真实扣减 skus.stock、累加 products.sales_count
 *
 * @param {object} notifyPayload - 微信回调原始数据
 * @returns {Promise<{ handled: boolean, orderNo?: string, duplicate?: boolean }>}
 */
async function handlePayNotify(notifyPayload) {
  const orderNo = notifyPayload?.out_trade_no;
  if (!orderNo) {
    const err = new Error("回调缺少订单号");
    err.status = 400;
    throw err;
  }

  const order = await orderModel.findByOrderNo(orderNo);
  if (!order) {
    const err = new Error("订单不存在");
    err.status = 404;
    throw err;
  }

  // 幂等：已进入待发货及之后状态，视为已处理
  if (order.status !== OrderStatus.PENDING_PAY) {
    if (order.status === OrderStatus.PENDING_SHIP) {
      return { handled: true, orderNo, duplicate: true };
    }
    const err = new Error("订单状态不允许支付");
    err.status = 400;
    throw err;
  }

  const result = await orderModel.markPaidAndDeductStock(order.id, {
    wx_pay_no: notifyPayload.transaction_id || null,
    pay_time: new Date(),
  });

  return { handled: true, orderNo, duplicate: Boolean(result.duplicate) };
}

module.exports = {
  handlePayNotify,
};
