/** C 端 API 基址 */
// 本地联调：指向本机后端；上线前改回 https://api.jinxinhua.cn
export const API_BASE_URL = "http://127.0.0.1:3000";

/**
 * 商品模块 Mock 开关
 * - true：走本地 Mock，不发起真实网络请求（后端未就绪时使用）
 * - false：调用真实 API（后端联调时改为 false）
 */
export const USE_PRODUCT_MOCK = false;

/** Mock 请求模拟延迟（毫秒），用于测试 Loading 状态 */
export const MOCK_REQUEST_DELAY_MS = 600;

/**
 * 本地联调免微信登录：填入后端签发的 JWT；留空则走正常未登录态
 * 微信开发者工具也可在 Storage 手动写入 key=`token`
 * 上线前务必清空
 */
export const DEV_AUTH_TOKEN =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwib3BlbmlkIjoib3BlbmlkXzEyMzQ1NiIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxNzg0MDAxMTAyLCJleHAiOjE3ODQ2MDU5MDJ9._bUuYlEMo_oKLZWsA0jWvyHBW7OHd0ZamVwLXevftbU";
