const AUTH_KEY = 'admin_auth'

export function isLoggedIn() {
  return sessionStorage.getItem(AUTH_KEY) === '1'
}

export function setLoggedIn() {
  sessionStorage.setItem(AUTH_KEY, '1')
}

export function clearAuth() {
  sessionStorage.removeItem(AUTH_KEY)
}
