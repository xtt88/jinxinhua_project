import request from '../utils/request'

/**
 * 管理员登录（手机号 + 密码）
 * @param {{ phone: string, password: string }} params
 * @returns {Promise<{ token: string, expiresIn: string, phone: string, name: string | null, role: string }>}
 */
export function login(params) {
  return request.post('/api/auth/login', params)
}

/**
 * 获取当前登录管理员信息
 * @returns {Promise<{ name: string | null, phone: string, role: string }>}
 */
export function getUserInfo() {
  return request.get('/api/auth/me')
}
