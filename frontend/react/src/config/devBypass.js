/**
 * 开发调试：跳过登录校验。
 * 必须同时满足 DEV 模式且 VITE_DEV_BYPASS_LOGIN=true；生产构建恒为 false。
 */
export const devBypassLogin =
  import.meta.env.DEV && import.meta.env.VITE_DEV_BYPASS_LOGIN === 'true'
