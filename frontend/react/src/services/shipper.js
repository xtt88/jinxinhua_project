import request from '../utils/request'
import { USE_MOCK } from '../config/api'

const ADMIN_HEADERS = { 'X-Admin-Host': '1' }

const FALLBACK_SHIPPERS = [
  { code: 'ZTO', name: '中通快递', requireCustomerName: true },
  { code: 'STO', name: '申通快递', requireCustomerName: false },
  { code: 'YTO', name: '圆通速递', requireCustomerName: false },
  { code: 'YD', name: '韵达速递', requireCustomerName: false },
  { code: 'YZPY', name: '邮政快递包裹', requireCustomerName: false },
  { code: 'EMS', name: 'EMS', requireCustomerName: false },
  { code: 'SF', name: '顺丰速运', requireCustomerName: true },
  { code: 'JD', name: '京东快递', requireCustomerName: false },
  { code: 'JTSD', name: '极兔速递', requireCustomerName: false },
  { code: 'KYSY', name: '跨越速运', requireCustomerName: true },
]

/**
 * 获取支持的快递公司列表
 * @returns {Promise<Array<{ code: string, name: string, requireCustomerName?: boolean }>>}
 */
export async function getShippers() {
  if (USE_MOCK) {
    return FALLBACK_SHIPPERS
  }
  try {
    const data = await request.get('/api/shippers', { headers: ADMIN_HEADERS })
    return Array.isArray(data) ? data : FALLBACK_SHIPPERS
  } catch {
    return FALLBACK_SHIPPERS
  }
}
