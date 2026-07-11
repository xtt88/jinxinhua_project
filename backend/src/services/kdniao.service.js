const crypto = require("crypto");
const { kdniaoConfig, isKdniaoConfigured } = require("../config/kdniao");

/**
 * 快递鸟 DataSign：Base64(MD5(RequestData + AppKey))
 * @param {string} requestData
 * @param {string} [appKey]
 * @returns {string}
 */
function computeDataSign(requestData, appKey = kdniaoConfig.appKey) {
  const md5Hex = crypto
    .createHash("md5")
    .update(String(requestData) + String(appKey), "utf8")
    .digest("hex");
  return Buffer.from(md5Hex, "utf8").toString("base64");
}

/**
 * 校验快递鸟回调 DataSign
 * @param {string} requestData
 * @param {string} dataSign
 * @returns {boolean}
 */
function verifyDataSign(requestData, dataSign) {
  if (!requestData || !dataSign) {
    return false;
  }
  const expected = computeDataSign(requestData, kdniaoConfig.appKey);
  const actual = String(dataSign).trim();
  if (expected.length !== actual.length) {
    return false;
  }
  return crypto.timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(actual, "utf8")
  );
}

/**
 * @param {object} requestDataObj
 * @returns {Promise<object>}
 */
async function postKdniaoRequest(requestType, requestDataObj) {
  if (kdniaoConfig.mock) {
    return handleMockRequest(requestType, requestDataObj);
  }

  if (!isKdniaoConfigured()) {
    throw new Error("快递鸟未配置 EBusinessID / AppKey");
  }

  const requestData = JSON.stringify(requestDataObj);
  const dataSign = computeDataSign(requestData);
  const formBody = [
    `RequestData=${encodeURIComponent(requestData)}`,
    `EBusinessID=${encodeURIComponent(kdniaoConfig.eBusinessId)}`,
    `RequestType=${encodeURIComponent(String(requestType))}`,
    `DataSign=${encodeURIComponent(dataSign)}`,
    `DataType=2`,
  ].join("&");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), kdniaoConfig.httpTimeoutMs);

  try {
    const response = await fetch(kdniaoConfig.reqUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
      body: formBody,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`快递鸟 HTTP ${response.status}`);
    }

    const text = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("快递鸟响应非 JSON");
    }
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

function handleMockRequest(requestType, requestDataObj) {
  const logisticCode = requestDataObj.LogisticCode || "MOCK0001";
  const shipperCode = requestDataObj.ShipperCode || "SF";

  if (String(requestType) === String(kdniaoConfig.subscribeReqType)) {
    return {
      Success: true,
      Reason: "",
      EBusinessID: kdniaoConfig.eBusinessId || "mock-eid",
    };
  }

  if (String(requestType) === String(kdniaoConfig.queryReqType)) {
    return {
      Success: true,
      Reason: "",
      State: "2",
      LogisticCode: logisticCode,
      ShipperCode: shipperCode,
      Traces: [
        {
          AcceptTime: "2026-07-06 14:00:00",
          AcceptStation: "【北京市】快件已发出",
        },
        {
          AcceptTime: "2026-07-06 10:00:00",
          AcceptStation: "【北京市】快件已揽收",
        },
      ],
    };
  }

  return { Success: true, Reason: "" };
}

/**
 * 在途监控订阅
 * @param {{ shipperCode: string, logisticCode: string, customerName?: string|null }} params
 */
async function subscribeTrace(params) {
  const requestData = {
    ShipperCode: params.shipperCode,
    LogisticCode: params.logisticCode,
    Callback: kdniaoConfig.callbackUrl || undefined,
  };
  if (params.customerName) {
    requestData.CustomerName = params.customerName;
  }
  return postKdniaoRequest(kdniaoConfig.subscribeReqType, requestData);
}

/**
 * 即时查询
 * @param {{ shipperCode: string, logisticCode: string, customerName?: string|null }} params
 */
async function queryTraceInstant(params) {
  const requestData = {
    ShipperCode: params.shipperCode,
    LogisticCode: params.logisticCode,
  };
  if (params.customerName) {
    requestData.CustomerName = params.customerName;
  }
  return postKdniaoRequest(kdniaoConfig.queryReqType, requestData);
}

/**
 * 解析回调 RequestData（支持 URL 编码 JSON 字符串或对象）
 * @param {string|object} raw
 * @returns {object|null}
 */
function parseCallbackRequestData(raw) {
  if (raw == null) {
    return null;
  }
  if (typeof raw === "object") {
    return raw;
  }
  let text = String(raw).trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    // 已是明文 JSON
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * 从回调 payload 提取第一条 Data 项
 * @param {object} parsed
 * @returns {object|null}
 */
function extractCallbackDataItem(parsed) {
  if (!parsed || !Array.isArray(parsed.Data) || parsed.Data.length === 0) {
    return null;
  }
  return parsed.Data[0];
}

module.exports = {
  computeDataSign,
  verifyDataSign,
  subscribeTrace,
  queryTraceInstant,
  parseCallbackRequestData,
  extractCallbackDataItem,
  postKdniaoRequest,
};
