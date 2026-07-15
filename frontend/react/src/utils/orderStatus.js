/** 订单 status 枚举：0待付款 1已付款 2已发货 3已完成 4已取消 5退款中 6已退款 */
export const ORDER_STATUS = {
  PENDING_PAY: 0,
  PAID: 1,
  SHIPPED: 2,
  COMPLETED: 3,
  CANCELLED: 4,
  REFUNDING: 5,
  REFUNDED: 6,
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
  [ORDER_STATUS.PAID]: { label: '已付款', tone: 'paid' },
  [ORDER_STATUS.SHIPPED]: { label: '已发货', tone: 'shipped' },
  [ORDER_STATUS.COMPLETED]: { label: '已完成', tone: 'success' },
  [ORDER_STATUS.CANCELLED]: { label: '已取消', tone: 'neutral' },
  [ORDER_STATUS.REFUNDING]: { label: '退款中', tone: 'warning' },
  [ORDER_STATUS.REFUNDED]: { label: '已退款', tone: 'danger' },
}

export function getOrderStatusMeta(status) {
  return ORDER_STATUS_META[status] ?? { label: '未知', tone: 'neutral' }
}

/**
 * 主流程进度条：4 步（提交订单/已付款/已发货/已完成）
 * status 5/6 不打进主流程，用 branchTag 旁路展示
 */
export function getOrderProgress(status) {
  let current

  switch (status) {
    case ORDER_STATUS.PENDING_PAY:
    case ORDER_STATUS.CANCELLED:
      current = 0
      break
    case ORDER_STATUS.PAID:
    case ORDER_STATUS.REFUNDING:
    case ORDER_STATUS.REFUNDED:
      current = 1
      break
    case ORDER_STATUS.SHIPPED:
      current = 2
      break
    case ORDER_STATUS.COMPLETED:
      current = 3
      break
    default:
      current = 0
  }

  let branchTag = null
  if (status === ORDER_STATUS.CANCELLED) {
    branchTag = { label: '已取消', tone: 'neutral' }
  } else if (status === ORDER_STATUS.REFUNDING) {
    branchTag = { label: '退款中', tone: 'danger' }
  } else if (status === ORDER_STATUS.REFUNDED) {
    branchTag = { label: '已退款', tone: 'danger' }
  }

  return { current, branchTag }
}

/**
 * 从单一 status 派生支付状态与发货状态展示
 * @param {number} status
 * @returns {{ pay: { label: string, tone: 'pending' | 'paid' }, ship: { label: string, tone: 'neutral' | 'shipped' | 'success' | 'warning' | 'danger' } }}
 */
export function getStatusDisplay(status) {
  const pay =
    status === ORDER_STATUS.PENDING_PAY
      ? { label: '待付款', tone: 'pending' }
      : { label: '已付款', tone: 'paid' }

  let ship
  if (status < ORDER_STATUS.SHIPPED) {
    ship = { label: '未发货', tone: 'neutral' }
  } else if (status === ORDER_STATUS.SHIPPED) {
    ship = { label: '已发货', tone: 'shipped' }
  } else {
    ship = {
      label: SHIPPING_LABELS[status] || '已完成',
      tone:
        status === ORDER_STATUS.COMPLETED
          ? 'success'
          : status === ORDER_STATUS.REFUNDING
            ? 'warning'
            : status === ORDER_STATUS.REFUNDED
              ? 'danger'
              : 'neutral',
    }
  }

  return { pay, ship }
}

/** 状态是否允许流转（用于操作按钮展示） */
export function getAvailableTransitions(status) {
  switch (status) {
    case ORDER_STATUS.PAID:
      return [ORDER_STATUS.SHIPPED, ORDER_STATUS.REFUNDING]
    case ORDER_STATUS.SHIPPED:
      return [ORDER_STATUS.COMPLETED]
    case ORDER_STATUS.REFUNDING:
      return [ORDER_STATUS.REFUNDED]
    default:
      return []
  }
}
