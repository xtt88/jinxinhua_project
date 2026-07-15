/**
 * 订单状态常量与合法流转规则
 * 与 DB orders.status enum 一致，前后端统一引用
 *
 * 发货（pending_ship → pending_receive）、确认配送/签收（→ completed）
 * 不走通用 updateStatus，分别由专用接口处理。
 */

const OrderStatus = {
  PENDING_PAY: "pending_pay",
  PENDING_SHIP: "pending_ship",
  PENDING_RECEIVE: "pending_receive",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  REFUNDING: "refunding",
  REFUNDED: "refunded",
};

/** 全部合法值（用于参数校验） */
const ORDER_STATUS_VALUES = Object.values(OrderStatus);

const OrderStatusLabel = {
  [OrderStatus.PENDING_PAY]: "待付款",
  [OrderStatus.PENDING_SHIP]: "待发货",
  [OrderStatus.PENDING_RECEIVE]: "待收货",
  [OrderStatus.COMPLETED]: "已完成",
  [OrderStatus.CANCELLED]: "已取消",
  [OrderStatus.REFUNDING]: "退款中",
  [OrderStatus.REFUNDED]: "已退款",
};

/** 旧数字 status → 新字符串 enum（迁移/兼容参考，业务代码不再使用数字） */
const LegacyOrderStatusMap = {
  0: OrderStatus.PENDING_PAY,
  1: OrderStatus.PENDING_SHIP,
  2: OrderStatus.PENDING_RECEIVE,
  3: OrderStatus.COMPLETED,
  4: OrderStatus.CANCELLED,
  5: OrderStatus.REFUNDING,
  6: OrderStatus.REFUNDED,
};

/**
 * 通用状态机允许的下一状态
 * - pending_ship → pending_receive：仅 POST /ship
 * - pending_receive → completed：自行配送 POST /confirm-delivery；快递发货快递鸟回调（后续）
 */
const ALLOWED_TRANSITIONS = {
  [OrderStatus.PENDING_PAY]: [
    OrderStatus.PENDING_SHIP,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.PENDING_SHIP]: [OrderStatus.REFUNDING],
  [OrderStatus.PENDING_RECEIVE]: [],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.REFUNDING]: [OrderStatus.REFUNDED],
  [OrderStatus.REFUNDED]: [],
};

/**
 * 判断状态流转是否合法
 * @param {string} fromStatus
 * @param {string} toStatus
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
  ORDER_STATUS_VALUES,
  OrderStatusLabel,
  LegacyOrderStatusMap,
  ALLOWED_TRANSITIONS,
  canTransition,
};
