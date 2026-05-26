const orderModel = require("../models/order.model");
const { OrderStatus } = require("../constants/orderStatus");

/**
 * 处理微信支付回调（需验证签名，此处为骨架，接入时补充验签逻辑）
 * @param {object} notifyPayload - 微信回调原始数据
 * @returns {Promise<{ handled: boolean, orderNo?: string }>}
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

  // 幂等：已付款则直接返回成功
  if (order.status === OrderStatus.PAID) {
    return { handled: true, orderNo, duplicate: true };
  }

  if (order.status !== OrderStatus.PENDING_PAYMENT) {
    const err = new Error("订单状态不允许支付");
    err.status = 400;
    throw err;
  }

  await orderModel.updateStatus(order.id, OrderStatus.PAID, {
    wx_pay_no: notifyPayload.transaction_id || null,
    pay_time: new Date(),
  });

  return { handled: true, orderNo };
}

module.exports = {
  handlePayNotify,
};
