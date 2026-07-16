/**
 * 订单 status 枚举：与后端 orders.status / uni-app OrderStatus 字符串 enum 一致
 */
export const ORDER_STATUS = {
  PENDING_PAY: 'pending_pay',
  PENDING_SHIP: 'pending_ship',
  PENDING_RECEIVE: 'pending_receive',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  REFUNDING: 'refunding',
  REFUNDED: 'refunded',
}

/** 旧数字 status → 字符串（兼容历史 mock / 脏数据） */
const LEGACY_STATUS_MAP = {
  0: ORDER_STATUS.PENDING_PAY,
  1: ORDER_STATUS.PENDING_SHIP,
  2: ORDER_STATUS.PENDING_RECEIVE,
  3: ORDER_STATUS.COMPLETED,
  4: ORDER_STATUS.CANCELLED,
  5: ORDER_STATUS.REFUNDING,
  6: ORDER_STATUS.REFUNDED,
}

/**
 * 规范化订单状态为后端字符串 enum
 * @param {string | number | null | undefined} status
 * @returns {string}
 */
export function normalizeOrderStatus(status) {
  if (status == null || status === '') return ''
  if (typeof status === 'number' || /^\d+$/.test(String(status))) {
    return LEGACY_STATUS_MAP[Number(status)] || ''
  }
  return String(status)
}

const SHIPPING_LABELS = {
  [ORDER_STATUS.COMPLETED]: '已完成',
  [ORDER_STATUS.CANCELLED]: '已取消',
  [ORDER_STATUS.REFUNDING]: '退款中',
  [ORDER_STATUS.REFUNDED]: '已退款',
}

/** 订单整体状态标签（详情页右上角） */
export const ORDER_STATUS_META = {
  [ORDER_STATUS.PENDING_PAY]: { label: '待付款', tone: 'pending' },
  [ORDER_STATUS.PENDING_SHIP]: { label: '待发货', tone: 'paid' },
  [ORDER_STATUS.PENDING_RECEIVE]: { label: '待收货', tone: 'shipped' },
  [ORDER_STATUS.COMPLETED]: { label: '已完成', tone: 'success' },
  [ORDER_STATUS.CANCELLED]: { label: '已取消', tone: 'neutral' },
  [ORDER_STATUS.REFUNDING]: { label: '退款中', tone: 'warning' },
  [ORDER_STATUS.REFUNDED]: { label: '已退款', tone: 'danger' },
}

export function getOrderStatusMeta(status) {
  const normalized = normalizeOrderStatus(status)
  return ORDER_STATUS_META[normalized] ?? { label: '未知', tone: 'neutral' }
}

/**
 * 主流程进度条：4 步（提交订单/已付款/已发货/已完成）
 * refunding/refunded 不打进主流程，用 branchTag 旁路展示
 */
export function getOrderProgress(status) {
  const normalized = normalizeOrderStatus(status)
  let current

  switch (normalized) {
    case ORDER_STATUS.PENDING_PAY:
    case ORDER_STATUS.CANCELLED:
      current = 0
      break
    case ORDER_STATUS.PENDING_SHIP:
    case ORDER_STATUS.REFUNDING:
    case ORDER_STATUS.REFUNDED:
      current = 1
      break
    case ORDER_STATUS.PENDING_RECEIVE:
      current = 2
      break
    case ORDER_STATUS.COMPLETED:
      current = 3
      break
    default:
      current = 0
  }

  let branchTag = null
  if (normalized === ORDER_STATUS.CANCELLED) {
    branchTag = { label: '已取消', tone: 'neutral' }
  } else if (normalized === ORDER_STATUS.REFUNDING) {
    branchTag = { label: '退款中', tone: 'danger' }
  } else if (normalized === ORDER_STATUS.REFUNDED) {
    branchTag = { label: '已退款', tone: 'danger' }
  }

  return { current, branchTag }
}

/**
 * 从单一 status 派生支付状态与发货状态展示
 * @param {string | number} status
 */
export function getStatusDisplay(status) {
  const normalized = normalizeOrderStatus(status)
  const pay =
    normalized === ORDER_STATUS.PENDING_PAY
      ? { label: '待付款', tone: 'pending' }
      : { label: '已付款', tone: 'paid' }

  let ship
  if (
    normalized === ORDER_STATUS.PENDING_PAY ||
    normalized === ORDER_STATUS.PENDING_SHIP
  ) {
    ship = { label: '未发货', tone: 'neutral' }
  } else if (normalized === ORDER_STATUS.PENDING_RECEIVE) {
    ship = { label: '已发货', tone: 'shipped' }
  } else {
    ship = {
      label: SHIPPING_LABELS[normalized] || '已完成',
      tone:
        normalized === ORDER_STATUS.COMPLETED
          ? 'success'
          : normalized === ORDER_STATUS.REFUNDING
            ? 'warning'
            : normalized === ORDER_STATUS.REFUNDED
              ? 'danger'
              : 'neutral',
    }
  }

  return { pay, ship }
}

/**
 * 状态是否允许流转（用于操作按钮展示）
 * 发货 / 确认配送走专用接口，不走 PATCH status
 */
export function getAvailableTransitions(status) {
  const normalized = normalizeOrderStatus(status)
  switch (normalized) {
    case ORDER_STATUS.PENDING_SHIP:
      return [ORDER_STATUS.PENDING_RECEIVE, ORDER_STATUS.REFUNDING]
    case ORDER_STATUS.PENDING_RECEIVE:
      return [ORDER_STATUS.COMPLETED]
    case ORDER_STATUS.REFUNDING:
      return [ORDER_STATUS.REFUNDED]
    default:
      return []
  }
}

/** 主流程是否已到达「已完成」步骤（用于时间戳展示） */
export function isOrderCompleted(status) {
  return normalizeOrderStatus(status) === ORDER_STATUS.COMPLETED
}
