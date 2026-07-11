const { OrderNotifyEvent } = require("../constants/orderNotifyEvent");

/**
 * 订单状态变更通知（占位，后续对接微信订阅消息）
 *
 * @param {number} orderId
 * @param {import('../constants/orderNotifyEvent').OrderNotifyEvent[keyof import('../constants/orderNotifyEvent').OrderNotifyEvent]} eventType
 * @returns {Promise<void>}
 */
async function notifyOrderStatusChange(orderId, eventType) {
  // TODO: 接入微信订阅消息 SDK，按 eventType 区分推送文案
  console.log(`[orderNotify] orderId=${orderId}, event=${eventType}`);
}

module.exports = {
  notifyOrderStatusChange,
  OrderNotifyEvent,
};
