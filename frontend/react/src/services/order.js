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
    throw new Error('当前订单状态不可发货')
  }
  const {
    shipper_code,
    express_company,
    tracking_no,
    customer_name,
    ship_time,
  } = payload
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
  mockOrders[index] = {
    ...mockOrders[index],
    status: ORDER_STATUS.PENDING_RECEIVE,
    shipper_code: shipper_code || express_company || null,
    express_company: express_company || shipper_code || null,
    tracking_no: tracking_no || null,
    customer_name: customer_name || null,
    ship_time: ship_time || now,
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
    throw new Error('仅自行配送订单可确认配送完成')
  }
  if (normalizeOrderStatus(order.status) !== ORDER_STATUS.PENDING_RECEIVE) {
    throw new Error('仅待收货订单可确认配送完成')
  }
  if (!order.ship_time) {
    throw new Error('请先完成排期发货')
  }
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19)
  mockOrders[index] = {
    ...order,
    status: ORDER_STATUS.COMPLETED,
    updated_at: now,
  }
  return mockOrders[index]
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
 * 导出订单列表
 * @param {{ status?: string, order_no?: string }} params
 */
export async function exportOrders(params = {}) {
  return request.get('/api/export/orders', { params, headers: ADMIN_HEADERS })
}
