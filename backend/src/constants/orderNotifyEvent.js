/**
 * 订单状态变更通知事件类型
 * 供 notifyOrderStatusChange(orderId, eventType) 使用
 */

const OrderNotifyEvent = {
  /** 已发货（快递）或已排配送（自行配送） */
  SHIPPED: "shipped",
  /** 配送完成（自行配送确认）或签收完成（快递鸟回调，后续接入） */
  DELIVERED: "delivered",
};

const ORDER_NOTIFY_EVENT_VALUES = Object.values(OrderNotifyEvent);

module.exports = {
  OrderNotifyEvent,
  ORDER_NOTIFY_EVENT_VALUES,
};
