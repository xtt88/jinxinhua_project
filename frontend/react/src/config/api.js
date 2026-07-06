/**
 * 设为 true 时，services 层部分接口走 mock，无需远程/本地后端。
 * 本地开发：在 frontend/react/.env.development.local 中写入 VITE_USE_MOCK=true
 */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'
