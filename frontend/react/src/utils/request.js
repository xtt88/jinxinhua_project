import useAuthStore, { getAuthToken } from '../store/authStore'

const baseURL = import.meta.env.VITE_API_BASE_URL || ''

class ApiError extends Error {
  constructor(message, code, httpStatus) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.httpStatus = httpStatus
  }
}

async function parseResponse(response) {
  let payload
  try {
    payload = await response.json()
  } catch {
    throw new ApiError('网络异常，请稍后重试', null, response.status)
  }

  if (payload.code !== 0) {
    if (response.status === 401) {
      useAuthStore.getState().clearAuth()
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    throw new ApiError(payload.msg || '请求失败', payload.code, response.status)
  }

  return payload.data
}

async function request(method, url, data) {
  const token = getAuthToken()
  const headers = {
    Accept: 'application/json',
  }

  if (data !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetch(`${baseURL}${url}`, {
      method,
      headers,
      body: data !== undefined ? JSON.stringify(data) : undefined,
    })
  } catch {
    throw new ApiError('网络异常，请稍后重试')
  }

  return parseResponse(response)
}

const http = {
  get(url) {
    return request('GET', url)
  },
  post(url, data) {
    return request('POST', url, data)
  },
  put(url, data) {
    return request('PUT', url, data)
  },
  delete(url) {
    return request('DELETE', url)
  },
}

export { ApiError }
export default http
