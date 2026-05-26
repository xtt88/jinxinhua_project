/**
 * 订单状态常量与合法流转规则
 * 禁止跨级跳转（cursorrules 订单状态机）
 */

const OrderStatus = {
  PENDING_PAYMENT: 0,
  PAID: 1,
  SHIPPED: 2,
  COMPLETED: 3,
  CANCELLED: 4,
  REFUNDING: 5,
  REFUNDED: 6,
};

const OrderStatusLabel = {
  [OrderStatus.PENDING_PAYMENT]: "待付款",
  [OrderStatus.PAID]: "已付款",
  [OrderStatus.SHIPPED]: "已发货",
  [OrderStatus.COMPLETED]: "已完成",
  [OrderStatus.CANCELLED]: "已取消",
  [OrderStatus.REFUNDING]: "退款中",
  [OrderStatus.REFUNDED]: "已退款",
};

/** 允许的下一状态集合 */
const ALLOWED_TRANSITIONS = {
  [OrderStatus.PENDING_PAYMENT]: [
    OrderStatus.PAID,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.PAID]: [
    OrderStatus.SHIPPED,
    OrderStatus.REFUNDING,
  ],
  [OrderStatus.SHIPPED]: [OrderStatus.COMPLETED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.REFUNDING]: [OrderStatus.REFUNDED],
  [OrderStatus.REFUNDED]: [],
};

/**
 * 判断状态流转是否合法
 * @param {number} fromStatus
 * @param {number} toStatus
 * @returns {boolean}
 */
function canTransition(fromStatus, toStatus) {
  const allowed = ALLOWED_TRANSITIONS[fromStatus];
  if (!allowed) {
    return false;
  }
  return allowed.includes(toStatus);
}

module.exports = {
  OrderStatus,
  OrderStatusLabel,
  ALLOWED_TRANSITIONS,
  canTransition,
};
