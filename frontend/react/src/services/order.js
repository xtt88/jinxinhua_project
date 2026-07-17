import { USE_MOCK } from '../config/api'
import request from '../utils/request'
import { ORDER_STATUS, normalizeOrderStatus } from '../utils/orderStatus'

const ADMIN_HEADERS = { 'X-Admin-Host': '1' }
const MOCK_DELAY_MS = 400

const MOCK_ORDER_ITEMS = {
  1001: [
    {
      id: 1,
      order_id: 1001,
      product_id: 101,
      quantity: 2,
      unit_price: 14950,
      subtotal: 29900,
      product_snap: {
        id: 101,
        brand_name: '金盏花',
        product_name: '保湿面霜',
        min_price: 14950,
        main_images: [],
      },
    },
  ],
  1002: [
    {
      id: 2,
      order_id: 1002,
      product_id: 102,
      quantity: 1,
      unit_price: 15800,
      subtotal: 15800,
      product_snap: {
        id: 102,
        brand_name: '玫瑰',
        product_name: '精华水',
        min_price: 15800,
        main_images: [],
      },
    },
  ],
  1003: [
    {
      id: 3,
      order_id: 1003,
      product_id: 103,
      quantity: 1,
      unit_price: 8900,
      subtotal: 8900,
      product_snap: {
        id: 103,
        brand_name: '薰衣草',
        product_name: '舒缓面膜',
        min_price: 8900,
        main_images: [],
      },
    },
  ],
  1004: [
    {
      id: 4,
      order_id: 1004,
      product_id: 104,
      quantity: 3,
      unit_price: 1500,
      subtotal: 4500,
      product_snap: {
        id: 104,
        brand_name: '茶树',
        product_name: '控油洁面',
        min_price: 1500,
        main_images: [],
      },
    },
  ],
  1005: [
    {
      id: 5,
      order_id: 1005,
      product_id: 105,
      quantity: 1,
      unit_price: 52000,
      subtotal: 52000,
      product_snap: {
        id: 105,
        brand_name: '维C',
        product_name: '亮肤精华',
        min_price: 52000,
        main_images: [],
      },
    },
  ],
}

const MOCK_ORDERS = [
  {
    id: 1001,
    order_no: 'JX20250701120001001',
    user_id: 12,
    address_id: 1,
    total_amount: 29900,
    freight: 0,
    pay_amount: 29900,
    status: ORDER_STATUS.PENDING_SHIP,
    pay_time: '2025-07-01 10:30:00',
    created_at: '2025-07-01 10:28:15',
    updated_at: '2025-07-01 10:30:00',
    wx_pay_no: '4200002815202507011234567890',
    remark: null,
    express_way: 0,
    express_company: null,
    tracking_no: null,
    ship_time: null,
    buyer_name: '张三',
    buyer_phone: '13800138000',
    address_snap: {
      province: '广东省',
      city: '深圳市',
      district: '南山区',
      detail: '科技园南路88号创新大厦A座1201',
    },
    items_count: 2,
    items_preview: { product_name: '金盏花保湿面霜', image: '' },
  },
  {
    id: 1002,
    order_no: 'JX20250701110002002',
    user_id: 8,
    address_id: null,
    total_amount: 15800,
    freight: 0,
    pay_amount: 15800,
    status: ORDER_STATUS.REFUNDING,
    pay_time: '2025-06-30 16:20:00',
    created_at: '2025-06-30 16:18:42',
    updated_at: '2025-07-01 09:10:00',
    wx_pay_no: '4200002815202506309876543210',
    remark: '客户申请退款',
    express_way: 0,
    express_company: null,
    tracking_no: null,
    ship_time: null,
    buyer_name: null,
    buyer_phone: null,
    address_snap: null,
    items_count: 1,
    items_preview: { product_name: '玫瑰精华水', image: '' },
  },
  {
    id: 1003,
    order_no: 'JX20250629140003003',
    user_id: 5,
    address_id: 2,
    total_amount: 8900,
    freight: 0,
    pay_amount: 8900,
    status: ORDER_STATUS.PENDING_RECEIVE,
    pay_time: '2025-06-29 14:05:00',
    created_at: '2025-06-29 14:02:11',
    updated_at: '2025-06-30 11:00:00',
    wx_pay_no: '4200002815202506291122334455',
    remark: null,
    express_way: 0,
    express_company: '顺丰速运',
    shipper_code: 'SF',
    tracking_no: 'SF1234567890',
    ship_time: '2025-06-30 11:00:00',
    buyer_name: '李四',
    buyer_phone: '13900139000',
    address_snap: {
      province: '浙江省',
      city: '杭州市',
      district: '西湖区',
      detail: '文三路478号华星时代广场',
    },
    items_count: 1,
    items_preview: { product_name: '薰衣草舒缓面膜', image: '' },
  },
  {
    id: 1004,
    order_no: 'JX20250628100004004',
    user_id: 3,
    address_id: 3,
    total_amount: 4500,
    freight: 0,
    pay_amount: 4500,
    status: ORDER_STATUS.PENDING_PAY,
    pay_time: null,
    created_at: '2025-06-28 10:15:33',
    updated_at: '2025-06-28 10:15:33',
    wx_pay_no: null,
    remark: null,
    express_way: 0,
    express_company: null,
    tracking_no: null,
    ship_time: null,
    buyer_name: '王五',
    buyer_phone: '13700137000',
    address_snap: {
      province: '北京市',
      city: '北京市',
      district: '朝阳区',
      detail: '建国门外大街1号国贸三期',
    },
    items_count: 3,
    items_preview: { product_name: '茶树控油洁面', image: '' },
  },
  {
    id: 1005,
    order_no: 'JX20250627150005005',
    user_id: 20,
    address_id: 4,
    total_amount: 52000,
    freight: 0,
    pay_amount: 52000,
    status: ORDER_STATUS.COMPLETED,
    pay_time: '2025-06-27 15:30:00',
    created_at: '2025-06-27 15:28:00',
    updated_at: '2025-07-01 08:00:00',
    wx_pay_no: '4200002815202506275566778899',
    remark: null,
    express_way: 0,
    express_company: '中通快递',
    shipper_code: 'ZTO',
    tracking_no: 'ZT9876543210',
    ship_time: '2025-06-28 09:00:00',
    buyer_name: '赵六',
    buyer_phone: '13600136000',
    address_snap: {
      province: '上海市',
      city: '上海市',
      district: '浦东新区',
      detail: '陆家嘴环路1000号',
    },
    items_count: 1,
    items_preview: { product_name: '维C亮肤精华', image: '' },
  },
  {
    id: 1006,
    order_no: 'JX20250702100006006',
    user_id: 15,
    address_id: 5,
    total_amount: 12800,
    freight: 0,
    pay_amount: 12800,
    status: ORDER_STATUS.PENDING_RECEIVE,
    pay_time: '2025-07-02 09:00:00',
    created_at: '2025-07-02 08:55:00',
    updated_at: '2025-07-02 10:00:00',
    wx_pay_no: '4200002815202507021122334455',
    remark: null,
    express_way: 1,
    express_company: null,
    shipper_code: null,
    tracking_no: null,
    ship_time: '2025-07-05',
    buyer_name: '周七',
    buyer_phone: '13500135000',
    address_snap: {
      province: '广东省',
      city: '广州市',
      district: '天河区',
      detail: '体育西路103号',
    },
    items_count: 1,
    items_preview: { product_name: '玫瑰精华水', image: '' },
  },
]

let mockOrders = [...MOCK_ORDERS]

function mockDelay() {
  return new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS))
}

function filterMockOrders(params = {}) {
  let result = [...mockOrders]

  if (params.status !== undefined && params.status !== '' && params.status != null) {
    const status = normalizeOrderStatus(params.status)
    result = result.filter(
      (item) => normalizeOrderStatus(item.status) === status,
    )
  }

  if (params.order_no) {
    const orderNo = String(params.order_no).trim()
    result = result.filter((item) => item.order_no === orderNo)
  }

  return result
}

async function mockGetOrderList(params = {}) {
  await mockDelay()
  const page = Math.max(1, Number(params.page) || 1)
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 20))
  const filtered = filterMockOrders(params)
  const start = (page - 1) * pageSize
  const list = filtered.slice(start, start + pageSize)
  return { list, total: filtered.length, page, pageSize }
}

async function mockGetOrderDetail(id) {
  await mockDelay()
  const order = mockOrders.find((item) => item.id === Number(id))
  if (!order) {
    throw new Error('订单不存在')
  }
  return {
    ...order,
    items: MOCK_ORDER_ITEMS[order.id] ?? [],
  }
}

async function mockUpdateOrderStatus(id, status) {
  await mockDelay()
  const index = mockOrders.findIndex((item) => item.id === Number(id))
  if (index === -1) {
    throw new Error('订单不存在')
  }
  mockOrders[index] = {
    ...mockOrders[index],
    status: normalizeOrderStatus(status),
    updated_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
  }
  return mockOrders[index]
}

async function mockShipOrder(id, payload = {}) {
  await mockDelay()
  const index = mockOrders.findIndex((item) => item.id === Number(id))
  if (index === -1) {
    throw new Error('订单不存在')
  }
  if (normalizeOrderStatus(mockOrders[index].status) !== ORDER_STATUS.PENDING_SHIP) {
    const err = new Error('仅待发货订单可发货')
    err.code = 44006
    throw err
  }

  const expressWay = Number(payload.express_way)
  if (expressWay !== 0 && expressWay !== 1) {
    const err = new Error('配送方式无效')
    err.code = 44007
    throw err
  }

  const now = new Date().toISOString().replace('T', ' ').slice(0, 19)

  if (expressWay === 1) {
    const {
      shipper_code,
      tracking_no,
      customer_name,
    } = payload
    if (
      shipper_code !== undefined ||
      tracking_no !== undefined ||
      customer_name !== undefined
    ) {
      const err = new Error('自行配送订单无需填写快递信息')
      err.code = 44007
      throw err
    }
    const shipTimeRaw = payload.ship_time
    let shipTime = null
    if (
      shipTimeRaw !== undefined &&
      shipTimeRaw !== null &&
      String(shipTimeRaw).trim() !== ''
    ) {
      shipTime = String(shipTimeRaw).trim()
      if (!/^\d{4}-\d{2}-\d{2}$/.test(shipTime)) {
        const err = new Error('ship_time 格式须为 YYYY-MM-DD')
        err.code = 44007
        throw err
      }
    }
    mockOrders[index] = {
      ...mockOrders[index],
      status: ORDER_STATUS.PENDING_RECEIVE,
      express_way: 1,
      ship_time: shipTime,
      shipper_code: null,
      express_company: null,
      tracking_no: null,
      customer_name: null,
      updated_at: now,
    }
    return mockOrders[index]
  }

  const { ship_time } = payload
  if (ship_time !== undefined) {
    const err = new Error('快递发货订单无需填写 ship_time')
    err.code = 44007
    throw err
  }

  const {
    shipper_code,
    express_company,
    tracking_no,
    customer_name,
  } = payload
  if (!shipper_code || !tracking_no) {
    const err = new Error('发货时 shipper_code 与 tracking_no 为必填项')
    err.code = 44007
    throw err
  }

  mockOrders[index] = {
    ...mockOrders[index],
    status: ORDER_STATUS.PENDING_RECEIVE,
    express_way: 0,
    shipper_code: shipper_code || express_company || null,
    express_company: express_company || shipper_code || null,
    tracking_no: tracking_no || null,
    customer_name: customer_name || null,
    ship_time: null,
    updated_at: now,
  }
  return mockOrders[index]
}

async function mockConfirmDelivery(id) {
  await mockDelay()
  const index = mockOrders.findIndex((item) => item.id === Number(id))
  if (index === -1) {
    throw new Error('订单不存在')
  }
  const order = mockOrders[index]
  if (Number(order.express_way) !== 1) {
    const err = new Error('非自行配送订单')
    err.code = 44009
    throw err
  }
  if (normalizeOrderStatus(order.status) !== ORDER_STATUS.PENDING_RECEIVE) {
    const err = new Error('订单当前状态不支持此操作')
    err.code = 44011
    throw err
  }
  if (!order.ship_time) {
    const err = new Error('请先完成仓库排期')
    err.code = 44010
    throw err
  }
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
  mockOrders[index] = {
    ...order,
    status: ORDER_STATUS.COMPLETED,
    updated_at: now,
  }
  return mockOrders[index]
}

async function mockUpdateShipTime(id, shipTime) {
  await mockDelay()
  const index = mockOrders.findIndex((item) => item.id === Number(id))
  if (index === -1) {
    throw new Error('订单不存在')
  }
  const order = mockOrders[index]
  if (Number(order.express_way) !== 1) {
    const err = new Error('该订单非自行配送，无法填写排期时间')
    err.code = 44009
    throw err
  }
  if (normalizeOrderStatus(order.status) !== ORDER_STATUS.PENDING_RECEIVE) {
    const err = new Error('仅待收货订单可填写或修改排期时间')
    err.code = 44012
    throw err
  }
  const trimmed = String(shipTime || '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const err = new Error('ship_time 为必填项，格式须为 YYYY-MM-DD')
    err.code = 44007
    throw err
  }
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
  mockOrders[index] = {
    ...order,
    ship_time: trimmed,
    updated_at: now,
  }
  return mockOrders[index]
}

async function mockUnshipOrder(id) {
  await mockDelay()
  const index = mockOrders.findIndex((item) => item.id === Number(id))
  if (index === -1) {
    const err = new Error('订单不存在')
    err.code = 40404
    throw err
  }
  const order = mockOrders[index]
  if (Number(order.express_way) !== 1) {
    const err = new Error('该订单非自行配送，无法撤销发货')
    err.code = 44009
    throw err
  }
  if (normalizeOrderStatus(order.status) !== ORDER_STATUS.PENDING_RECEIVE) {
    const err = new Error('仅待收货订单可撤销发货')
    err.code = 44014
    throw err
  }
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
  mockOrders[index] = {
    ...order,
    status: ORDER_STATUS.PENDING_SHIP,
    express_way: null,
    ship_time: null,
    shipper_code: null,
    express_company: null,
    tracking_no: null,
    customer_name: null,
    updated_at: now,
  }
  return mockOrders[index]
}

const MOCK_LOGISTICS_BY_ORDER_ID = {
  1003: {
    state: 2,
    state_label: '运输中',
    tracks: [
      { time: '2025-06-30 14:20:00', station: '快件到达【杭州转运中心】' },
      { time: '2025-06-30 11:00:00', station: '快件已从【深圳转运中心】发出' },
      { time: '2025-06-30 08:30:00', station: '顺丰速运已揽收' },
    ],
    last_update_time: '2025-06-30 14:20:00',
    delayed: false,
    delay_hint: null,
    no_tracking: false,
    api_request_count: 2,
    is_subscribed: 1,
    subscribe_time: '2025-06-30 11:00:00',
  },
  1005: {
    state: 3,
    state_label: '已签收',
    tracks: [
      { time: '2025-07-01 08:00:00', station: '快件已签收，签收人：本人签收' },
      { time: '2025-06-29 16:00:00', station: '快件到达【上海浦东营业点】' },
      { time: '2025-06-28 09:00:00', station: '中通快递已揽收' },
    ],
    last_update_time: '2025-07-01 08:00:00',
    delayed: false,
    delay_hint: null,
    no_tracking: false,
    api_request_count: 5,
    is_subscribed: 0,
    subscribe_time: '2025-06-28 09:00:00',
  },
}

async function mockGetOrderLogistics(id) {
  await mockDelay()
  const order = mockOrders.find((item) => item.id === Number(id))
  if (!order) {
    throw new Error('订单不存在')
  }
  if (Number(order.express_way) !== 0) {
    return {
      state: null,
      state_label: null,
      tracks: [],
      last_update_time: null,
      delayed: false,
      delay_hint: null,
      no_tracking: true,
      api_request_count: 0,
      is_subscribed: 0,
      subscribe_time: null,
    }
  }
  if (MOCK_LOGISTICS_BY_ORDER_ID[order.id]) {
    return MOCK_LOGISTICS_BY_ORDER_ID[order.id]
  }
  return {
    state: 0,
    state_label: '无轨迹',
    tracks: [],
    last_update_time: null,
    delayed: false,
    delay_hint: null,
    no_tracking: !order.tracking_no,
    api_request_count: 0,
    is_subscribed: 0,
    subscribe_time: null,
  }
}

/**
 * 获取订单列表（B 端）
 * @param {{ status?: string, order_no?: string, page?: number, pageSize?: number }} params
 */
export async function getOrderList(params = {}) {
  if (USE_MOCK) {
    return mockGetOrderList(params)
  }
  return request.get('/api/orders', { params, headers: ADMIN_HEADERS })
}

/**
 * 获取订单详情（B 端）
 * @param {number | string} id
 */
export async function getOrderDetail(id) {
  if (USE_MOCK) {
    return mockGetOrderDetail(id)
  }
  return request.get(`/api/orders/${id}`, { headers: ADMIN_HEADERS })
}

/**
 * 更新订单状态（通用流转：如 refunding → refunded）
 * 发货 / 确认配送请用 shipOrder / confirmDelivery
 * @param {number | string} id
 * @param {string} status
 */
export async function updateOrderStatus(id, status) {
  if (USE_MOCK) {
    return mockUpdateOrderStatus(id, status)
  }
  return request.patch(`/api/orders/${id}/status`, { status }, { headers: ADMIN_HEADERS })
}

/**
 * 订单发货 / 自行配送排期
 * @param {number | string} id
 * @param {{ shipper_code?: string, tracking_no?: string, customer_name?: string, ship_time?: string }} data
 */
export async function shipOrder(id, data) {
  if (USE_MOCK) {
    return mockShipOrder(id, data)
  }
  return request.post(`/api/orders/${id}/ship`, data, { headers: ADMIN_HEADERS })
}

/**
 * 确认自行配送完成
 * @param {number | string} id
 */
export async function confirmDelivery(id) {
  if (USE_MOCK) {
    return mockConfirmDelivery(id)
  }
  return request.post(`/api/orders/${id}/confirm-delivery`, {}, { headers: ADMIN_HEADERS })
}

/**
 * 填写 / 修改自行配送排期时间
 * @param {number | string} id
 * @param {string} shipTime YYYY-MM-DD
 */
export async function updateShipTime(id, shipTime) {
  if (USE_MOCK) {
    return mockUpdateShipTime(id, shipTime)
  }
  return request.patch(
    `/api/orders/${id}/ship-time`,
    { ship_time: shipTime },
    { headers: ADMIN_HEADERS },
  )
}

/**
 * 撤销自行配送发货（pending_receive → pending_ship）
 * @param {number | string} id
 */
export async function unshipOrder(id) {
  if (USE_MOCK) {
    return mockUnshipOrder(id)
  }
  return request.post(`/api/orders/${id}/unship`, {}, { headers: ADMIN_HEADERS })
}

/**
 * 获取订单物流轨迹（B 端）
 * @param {number | string} orderId
 * @returns {Promise<{
 *   state: number | null,
 *   state_label: string | null,
 *   tracks: { time: string, station: string }[],
 *   last_update_time: string | null,
 *   delayed: boolean,
 *   delay_hint: string | null,
 *   no_tracking: boolean,
 *   api_request_count: number,
 *   is_subscribed: number,
 *   subscribe_time: string | null
 * }>}
 */
export async function getOrderLogistics(orderId) {
  if (USE_MOCK) {
    return mockGetOrderLogistics(orderId)
  }
  return request.get(`/api/orders/${orderId}/logistics`, { headers: ADMIN_HEADERS })
}

/**
 * 导出订单列表
 * @param {{ status?: string, order_no?: string }} params
 */
export async function exportOrders(params = {}) {
  return request.get('/api/export/orders', { params, headers: ADMIN_HEADERS })
}
