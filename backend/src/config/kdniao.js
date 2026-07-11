require("./env");
const { getEnv } = require("./env");

const kdniaoConfig = {
  eBusinessId: getEnv("KDNIAO_EBUSINESS_ID", ""),
  appKey: getEnv("KDNIAO_APP_KEY", ""),
  reqUrl: getEnv(
    "KDNIAO_REQ_URL",
    "https://api.kdniao.com/Ebusiness/EbusinessOrderHandle.aspx"
  ),
  subscribeReqType: getEnv("KDNIAO_SUBSCRIBE_REQ_TYPE", "8008"),
  queryReqType: getEnv("KDNIAO_QUERY_REQ_TYPE", "8001"),
  callbackUrl: getEnv("KDNIAO_CALLBACK_URL", ""),
  mock: getEnv("KDNIAO_MOCK", "false") === "true",
  httpTimeoutMs: Number(getEnv("KDNIAO_HTTP_TIMEOUT_MS", "8000")) || 8000,
};

const logisticsConfig = {
  repo: getEnv("LOGISTICS_REPO", "memory"),
  staleMinutes: Number(getEnv("LOGISTICS_STALE_MINUTES", "60")) || 60,
  refreshLockTtlSec: Number(getEnv("LOGISTICS_REFRESH_LOCK_TTL_SEC", "30")) || 30,
};

function isKdniaoConfigured() {
  return Boolean(kdniaoConfig.eBusinessId && kdniaoConfig.appKey);
}

module.exports = {
  kdniaoConfig,
  logisticsConfig,
  isKdniaoConfigured,
};
