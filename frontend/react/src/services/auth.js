import request from '../utils/request'

/**
 * 管理员登录
 * @param {{ phone: string, password: string }} params
 * @returns {Promise<{ token: string, adminInfo: object }>}
 */
export function login(params) {
  return request.post('/api/auth/login', params)
}
