import axios from 'axios'
import { message } from 'antd'
import { devBypassLogin } from '../config/devBypass'
import useAuthStore, { getAuthToken } from '../store/authStore'

/** 1002=未登录/凭证无效；1003=无权限，不应清 token */
const AUTH_ERROR_CODES = [1002]

export class ApiError extends Error {
  constructor(msg, code, httpStatus) {
    super(msg)
    this.name = 'ApiError'
    this.code = code
    this.httpStatus = httpStatus
  }
}

function redirectToLogin() {
  if (devBypassLogin) return

  useAuthStore.getState().clearAuth()
  if (window.location.pathname !== '/login') {
    window.location.href = '/login'
  }
}

function handleBusinessPayload(payload, httpStatus) {
  const { code, msg } = payload

  if (AUTH_ERROR_CODES.includes(code)) {
    redirectToLogin()
  }

  const errorMsg = msg || '请求失败'
  message.error(errorMsg)
  return Promise.reject(new ApiError(errorMsg, code, httpStatus))
}

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 30000,
  headers: {
    Accept: 'application/json',
  },
})

axiosInstance.interceptors.request.use((config) => {
  const token = getAuthToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

axiosInstance.interceptors.response.use(
  (response) => {
    const payload = response.data

    if (!payload || typeof payload.code !== 'number') {
      return payload
    }

    if (payload.code === 0) {
      return payload.data
    }

    return handleBusinessPayload(payload, response.status)
  },
  (error) => {
    const payload = error.response?.data

    if (payload && typeof payload.code === 'number') {
      return handleBusinessPayload(payload, error.response?.status)
    }

    message.error('网络异常，请稍后重试')
    return Promise.reject(
      new ApiError('网络异常，请稍后重试', null, error.response?.status)
    )
  }
)

const request = {
  get(url, config) {
    return axiosInstance.get(url, config)
  },
  post(url, data, config) {
    return axiosInstance.post(url, data, config)
  },
  put(url, data, config) {
    return axiosInstance.put(url, data, config)
  },
  patch(url, data, config) {
    return axiosInstance.patch(url, data, config)
  },
  delete(url, config) {
    return axiosInstance.delete(url, config)
  },
}

export default request
