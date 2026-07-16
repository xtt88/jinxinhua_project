const { OrderNotifyEvent } = require("../constants/orderNotifyEvent");
const { getEnv } = require("../config/env");

/**
 * 订单状态变更通知
 * - 配置 ORDER_NOTIFY_WEBHOOK_URL 时 POST JSON 到 webhook
 * - 未配置时仅结构化日志（不抛错，避免阻断主流程）
 *
 * @param {number} orderId
 * @param {string} eventType
 * @returns {Promise<void>}
 */
async function notifyOrderStatusChange(orderId, eventType) {
  const payload = {
    orderId: Number(orderId),
    event: eventType,
    at: new Date().toISOString(),
  };

  const webhookUrl = getEnv("ORDER_NOTIFY_WEBHOOK_URL", "");
  if (!webhookUrl) {
    console.log(
      `[orderNotify] orderId=${payload.orderId}, event=${payload.event}`
    );
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.warn(
        `[orderNotify] webhook HTTP ${res.status} orderId=${payload.orderId}`
      );
    }
  } catch (err) {
    console.warn(
      `[orderNotify] webhook failed orderId=${payload.orderId}:`,
      err.message || err
    );
  }
}

module.exports = {
  notifyOrderStatusChange,
  OrderNotifyEvent,
};
