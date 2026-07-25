const crypto = require("crypto");
const { ExpressWay } = require("../constants/expressWay");
const { OrderStatus } = require("../constants/orderStatus");
const {
  LogisticsState,
  LogisticsStateLabel,
  mapKdniaoRawState,
  formatTracksForClient,
} = require("../constants/logisticsState");
const { logisticsConfig } = require("../config/kdniao");
const { getLogisticsTrackRepo } = require("../repositories");
const orderModel = require("../models/order.model");
const kdniaoService = require("./kdniao.service");
const {
  notifyOrderStatusChange,
  OrderNotifyEvent,
} = require("./orderNotify.service");
const {
  acquireLock,
  releaseLock,
  logisticsRefreshLockKey,
} = require("../config/redis");

const TERMINAL_ORDER_STATUSES = new Set([
  OrderStatus.COMPLETED,
  OrderStatus.CANCELLED,
  OrderStatus.REFUNDED,
]);

// TODO(refund-backlog): 退款审核接口（docs/backend-api.md 标注待实现）上线时，
// 须在对应 controller 审核通过/进入 refunding 时调用 tryUnsubscribeOnTerminalStatus。
// 当前 gap：已发货且 is_subscribed=1 的订单一旦进入 refunding，会持续占用快递鸟订阅额度；
// TERMINAL_ORDER_STATUSES 不含 refunding，亦无退款路径兜底，无定时任务清理。

const DELAY_HINT = "物流信息可能稍有延迟";

/**
 * @param {Array<{AcceptTime?: string, AcceptStation?: string}>|null|undefined} tracks
 * @returns {string}
 */
function buildTracksFingerprint(tracks) {
  if (!Array.isArray(tracks) || tracks.length === 0) {
    return "empty";
  }
  const latest = tracks[0];
  const payload = `${latest.AcceptTime || ""}|${latest.AcceptStation || ""}|${tracks.length}`;
  return crypto.createHash("md5").update(payload, "utf8").digest("hex");
}

function isTerminalOrderStatus(status) {
  return TERMINAL_ORDER_STATUSES.has(status);
}

function shouldStopTracking(trackRecord, orderStatus) {
  if (isTerminalOrderStatus(orderStatus)) {
    return true;
  }
  if (trackRecord && Number(trackRecord.state) === LogisticsState.DELIVERED) {
    return true;
  }
  return false;
}

function parseDate(value) {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isStale(lastUpdateTime) {
  const date = parseDate(lastUpdateTime);
  if (!date) {
    return true;
  }
  const staleMs = logisticsConfig.staleMinutes * 60 * 1000;
  return Date.now() - date.getTime() > staleMs;
}

/**
 * 从 orders 权威履约字段构建快递鸟查询参数
 * @param {object} order
 * @param {object|null} [track] B 端兜底：历史数据仅写过轨迹表时
 */
function buildKdniaoParamsFromOrder(order, track = null) {
  return {
    shipperCode: order.shipper_code || track?.shipper_code,
    logisticCode: order.tracking_no || track?.logistic_code || undefined,
    customerName: order.customer_name || undefined,
  };
}

/**
 * 解析快递鸟即时查询 / 回调中的轨迹数据
 * @param {object} data
 */
function parseKdniaoTracePayload(data) {
  const rawState = data.State != null ? Number(data.State) : null;
  const state = mapKdniaoRawState(rawState);
  const traces = Array.isArray(data.Traces) ? data.Traces : [];
  return {
    state,
    raw_state: Number.isFinite(rawState) ? rawState : null,
    tracks_json: traces,
    last_update_time: new Date(),
  };
}

async function recordApiCall(orderNo) {
  const repo = getLogisticsTrackRepo();
  await repo.incrementApiRequestCount(orderNo);
}

/**
 * 发货成功后：确保 tracks 行存在并订阅快递鸟（失败不回滚发货）
 * 注意：正常链路由 order.model.shipOrder 事务内已写入 tracks；
 * 此处仅兜底补写 + 订阅。
 * @param {object} order 发货后的订单对象（可带临时 shipper_code / customer_name）
 * @param {{ shipper_code?: string, customer_name?: string }} [extra]
 */
async function onOrderShipped(order, extra = {}) {
  if (!order || order.express_way !== ExpressWay.COURIER) {
    return;
  }

  const repo = getLogisticsTrackRepo();
  const orderNo = order.order_no;
  const logisticCode = String(order.tracking_no || "").trim();
  const shipperCode = String(
    extra.shipper_code || order.shipper_code || ""
  ).trim();
  const customerName =
    extra.customer_name != null
      ? String(extra.customer_name).trim()
      : order.customer_name || undefined;

  if (!orderNo || !logisticCode || !shipperCode) {
    console.warn(
      "[logistics] onOrderShipped skip: missing tracking fields",
      orderNo
    );
    return;
  }

  let track = await repo.findByOrderNo(orderNo);
  if (!track) {
    track = await repo.createOnShip({
      order_no: orderNo,
      logistic_code: logisticCode,
      shipper_code: shipperCode,
    });
  }

  try {
    const result = await kdniaoService.subscribeTrace({
      shipperCode,
      logisticCode,
      customerName: customerName || undefined,
    });
    await recordApiCall(orderNo);

    if (result && result.Success) {
      await repo.updateByOrderNo(orderNo, {
        is_subscribed: 1,
        subscribe_time: new Date(),
        error_message: null,
      });
    } else {
      const reason = (result && result.Reason) || "订阅失败";
      await repo.updateByOrderNo(orderNo, {
        error_message: String(reason).slice(0, 2000),
      });
      console.error("[logistics] subscribe failed", orderNo, reason);
    }
  } catch (err) {
    await repo.updateByOrderNo(orderNo, {
      error_message: String(err.message || err).slice(0, 2000),
    });
    console.error("[logistics] subscribe error", orderNo, err.message);
    throw err;
  }
}

/**
 * 发货事务已写入 tracks 后的订阅入口（order.service 调用）
 */
async function subscribeAfterShip(order, extra = {}) {
  return onOrderShipped(order, extra);
}

/**
 * 取消在途监控订阅（本地标记 + 可选 API）
 * @param {string} orderNo
 */
async function cancelSubscription(orderNo) {
  const repo = getLogisticsTrackRepo();
  const track = await repo.findByOrderNo(orderNo);
  if (!track || !track.is_subscribed) {
    return;
  }

  await repo.updateByOrderNo(orderNo, {
    is_subscribed: 0,
  });
  console.log("[logistics] subscription cancelled", orderNo);
}

/**
 * 订单进入终态时由 controller 调用，避免 order.model 循环依赖。
 * 已接入：cancelOrder(cancelled)、confirmDelivery(completed)。
 * 未接入：退款审核（refunding/refunded）——见文件顶部 TODO(refund-backlog)。
 * @param {object} order
 */
async function tryUnsubscribeOnTerminalStatus(order) {
  if (!order || !order.order_no) {
    return;
  }
  if (!isTerminalOrderStatus(order.status)) {
    return;
  }
  try {
    await cancelSubscription(order.order_no);
  } catch (err) {
    console.error(
      "[logistics] tryUnsubscribeOnTerminalStatus failed",
      order.order_no,
      err.message
    );
  }
}

/**
 * 签收后完成订单 + 通知 + 取消订阅（乐观锁，幂等）
 * @param {object} order
 */
async function completeOrderIfDelivered(order) {
  if (!order || !order.id) {
    return;
  }

  const { completed, order: latestOrder } =
    await orderModel.completeFromLogistics(order.id);

  if (completed) {
    await notifyOrderStatusChange(order.id, OrderNotifyEvent.DELIVERED);
    await cancelSubscription(order.order_no);
    console.log("[logistics] order completed from callback", order.order_no);
  } else if (latestOrder && isTerminalOrderStatus(latestOrder.status)) {
    await cancelSubscription(order.order_no);
  }
}

/**
 * 快递鸟回调处理（验签后调用）
 * @param {object} body
 * @returns {Promise<{ success: boolean, reason?: string }>}
 */
async function handleCallback(body) {
  const requestDataRaw = body.RequestData ?? body.requestData;
  const dataSign = body.DataSign ?? body.dataSign;

  if (!kdniaoService.verifyDataSign(String(requestDataRaw), String(dataSign))) {
    return { success: false, reason: "DataSign 校验失败" };
  }

  const parsed = kdniaoService.parseCallbackRequestData(requestDataRaw);
  const dataItem = kdniaoService.extractCallbackDataItem(parsed);
  if (!dataItem || !dataItem.LogisticCode) {
    return { success: false, reason: "回调数据无效" };
  }

  const repo = getLogisticsTrackRepo();
  const track = await repo.findByLogisticCode(String(dataItem.LogisticCode));
  if (!track) {
    console.warn(
      "[logistics] callback unknown logistic_code",
      dataItem.LogisticCode
    );
    return { success: true };
  }

  const order = await orderModel.findByOrderNo(track.order_no);
  if (!order) {
    return { success: true };
  }

  const incomingTracks = Array.isArray(dataItem.Traces) ? dataItem.Traces : [];
  const incomingFingerprint = buildTracksFingerprint(incomingTracks);
  const existingFingerprint = buildTracksFingerprint(track.tracks_json);

  if (
    incomingFingerprint === existingFingerprint &&
    Number(dataItem.State) === track.raw_state
  ) {
    return { success: true };
  }

  const tracePatch = parseKdniaoTracePayload(dataItem);
  await repo.updateByOrderNo(track.order_no, {
    ...tracePatch,
    error_message: null,
  });

  if (tracePatch.state === LogisticsState.DELIVERED) {
    await completeOrderIfDelivered(order);
  } else if (shouldStopTracking({ state: tracePatch.state }, order.status)) {
    await cancelSubscription(track.order_no);
  }

  return { success: true };
}

/**
 * 兜底即时查询并更新缓存
 * @param {object} order
 * @param {object} track
 * @returns {Promise<{ updated: boolean, delayed: boolean }>}
 */
async function refreshFromKdniao(order, track) {
  const orderNo = order.order_no;
  try {
    const result = await kdniaoService.queryTraceInstant(
      buildKdniaoParamsFromOrder(order, track)
    );
    await recordApiCall(orderNo);

    if (!result || !result.Success) {
      return { updated: false, delayed: true };
    }

    const repo = getLogisticsTrackRepo();
    const tracePatch = parseKdniaoTracePayload(result);
    await repo.updateByOrderNo(orderNo, {
      ...tracePatch,
      error_message: null,
    });

    if (tracePatch.state === LogisticsState.DELIVERED) {
      await completeOrderIfDelivered(order);
    } else if (shouldStopTracking({ state: tracePatch.state }, order.status)) {
      await cancelSubscription(orderNo);
    }

    return { updated: true, delayed: false };
  } catch (err) {
    const repo = getLogisticsTrackRepo();
    await repo.updateByOrderNo(orderNo, {
      error_message: String(err.message || err).slice(0, 2000),
    });
    console.error("[logistics] refreshFromKdniao failed", orderNo, err.message);
    return { updated: false, delayed: true };
  }
}

/**
 * 构建 B 端物流响应（可含 state / last_update_time；不含 error_message）
 * @param {object} params
 */
function buildAdminLogisticsResponse({
  state,
  tracks,
  lastUpdateTime,
  delayed = false,
  noTracking = false,
  apiRequestCount = 0,
  isSubscribed = 0,
  subscribeTime = null,
}) {
  return {
    state: noTracking ? null : state,
    state_label: noTracking ? null : LogisticsStateLabel[state] ?? null,
    tracks: tracks || [],
    last_update_time: lastUpdateTime || null,
    delayed,
    delay_hint: delayed ? DELAY_HINT : null,
    no_tracking: noTracking || false,
    api_request_count: apiRequestCount,
    is_subscribed: isSubscribed,
    subscribe_time: subscribeTime || null,
  };
}

/**
 * C 端物流占位（未发货 / 自行配送）
 * 红线：仅暴露 tracks，不依赖 order_logistics_tracks 其他字段
 */
function emptyTracksForClient({ noTracking = false, hint = null } = {}) {
  const payload = {
    tracks: [],
    no_tracking: !!noTracking,
  };
  if (hint) {
    payload.hint = hint;
  }
  return payload;
}

/**
 * C 端查询物流轨迹：仅 SELECT tracks_json，不做缓存刷新、不读其他字段
 * @param {object} order
 * @returns {Promise<{ tracks: Array, no_tracking: boolean, hint?: string }|null>}
 */
async function getTracksForClient(order) {
  if (!order) {
    return null;
  }

  if (order.express_way !== ExpressWay.COURIER) {
    return emptyTracksForClient({ noTracking: true });
  }

  const repo = getLogisticsTrackRepo();
  const row = await repo.findTracksJsonByOrderNo(order.order_no);
  if (!row) {
    return emptyTracksForClient();
  }

  return {
    tracks: formatTracksForClient(row.tracks_json),
    no_tracking: false,
  };
}

/**
 * B 端查询订单物流（读缓存 + 可选兜底刷新；可依赖轨迹表状态字段）
 * @param {object} order
 */
async function getLogisticsForOrder(order) {
  if (!order) {
    return null;
  }

  if (order.express_way !== ExpressWay.COURIER) {
    return buildAdminLogisticsResponse({
      state: null,
      tracks: [],
      lastUpdateTime: null,
      noTracking: true,
    });
  }

  const repo = getLogisticsTrackRepo();
  let track = await repo.findByOrderNo(order.order_no);
  let delayed = false;

  const needRefresh =
    track &&
    !shouldStopTracking(track, order.status) &&
    isStale(track.last_update_time);

  if (needRefresh) {
    const lockKey = logisticsRefreshLockKey(order.order_no);
    const locked = await acquireLock(
      lockKey,
      logisticsConfig.refreshLockTtlSec
    );
    if (locked) {
      try {
        const refreshResult = await refreshFromKdniao(order, track);
        delayed = refreshResult.delayed;
        track = await repo.findByOrderNo(order.order_no);
      } finally {
        await releaseLock(lockKey);
      }
    }
  }

  if (!track) {
    return buildAdminLogisticsResponse({
      state: LogisticsState.NONE,
      tracks: [],
      lastUpdateTime: null,
    });
  }

  return buildAdminLogisticsResponse({
    state: track.state,
    tracks: formatTracksForClient(track.tracks_json),
    lastUpdateTime: track.last_update_time,
    delayed,
    apiRequestCount: track.api_request_count,
    isSubscribed: track.is_subscribed,
    subscribeTime: track.subscribe_time,
  });
}

module.exports = {
  onOrderShipped,
  subscribeAfterShip,
  handleCallback,
  getTracksForClient,
  getLogisticsForOrder,
  emptyTracksForClient,
  tryUnsubscribeOnTerminalStatus,
  cancelSubscription,
  buildTracksFingerprint,
  DELAY_HINT,
};
