import { create } from 'zustand'

const TOKEN_KEY = 'auth_token'
const ADMIN_INFO_KEY = 'auth_admin_info'

function readStorage(storage) {
  try {
    const token = storage.getItem(TOKEN_KEY)
    const rawAdminInfo = storage.getItem(ADMIN_INFO_KEY)
    if (!token) return { token: null, adminInfo: null }
    return {
      token,
      adminInfo: rawAdminInfo ? JSON.parse(rawAdminInfo) : null,
    }
  } catch {
    return { token: null, adminInfo: null }
  }
}

function getStoredAuth() {
  const fromLocal = readStorage(localStorage)
  if (fromLocal.token) return fromLocal
  return readStorage(sessionStorage)
}

function clearBothStorages() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(ADMIN_INFO_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(ADMIN_INFO_KEY)
}

const initialAuth = getStoredAuth()

const useAuthStore = create((set) => ({
  token: initialAuth.token,
  adminInfo: initialAuth.adminInfo,

  setAuth(token, adminInfo, remember = false) {
    clearBothStorages()
    const storage = remember ? localStorage : sessionStorage
    storage.setItem(TOKEN_KEY, token)
    storage.setItem(ADMIN_INFO_KEY, JSON.stringify(adminInfo))
    set({ token, adminInfo })
  },

  clearAuth() {
    clearBothStorages()
    set({ token: null, adminInfo: null })
  },

  isAuthenticated() {
    return Boolean(useAuthStore.getState().token)
  },
}))

export function getAuthToken() {
  return useAuthStore.getState().token || getStoredAuth().token
}

export default useAuthStore
