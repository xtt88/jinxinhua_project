/** C 端 API 基址，与 docs/backend-api.md 一致 */
export const API_BASE_URL = "https://api.jinxinhua.cn";

/**
 * 商品模块 Mock 开关
 * - true：走本地 Mock，不发起真实网络请求（后端未就绪时使用）
 * - false：调用真实 API（后端联调时改为 false）
 */
export const USE_PRODUCT_MOCK = true;

/** Mock 请求模拟延迟（毫秒），用于测试 Loading 状态 */
export const MOCK_REQUEST_DELAY_MS = 600;
