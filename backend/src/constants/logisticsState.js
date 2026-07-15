/**
 * 物流简化状态（order_logistics_tracks.state）
 * 业务判断依据；快递鸟原始 State 存 raw_state
 */

const LogisticsState = {
  NONE: 0,
  PICKED_UP: 1,
  IN_TRANSIT: 2,
  DELIVERED: 3,
  PROBLEM: 4,
};

const LogisticsStateLabel = {
  [LogisticsState.NONE]: "无轨迹",
  [LogisticsState.PICKED_UP]: "已揽收",
  [LogisticsState.IN_TRANSIT]: "运输中",
  [LogisticsState.DELIVERED]: "已签收",
  [LogisticsState.PROBLEM]: "问题件",
};

/**
 * 快递鸟原始 State → 简化 state
 * @see https://www.kdniao.com/api-track
 * @param {number|string|null|undefined} rawState
 * @returns {number}
 */
function mapKdniaoRawState(rawState) {
  const n = Number(rawState);
  if (!Number.isFinite(n)) {
    return LogisticsState.NONE;
  }
  switch (n) {
    case 0:
      return LogisticsState.NONE;
    case 1:
      return LogisticsState.PICKED_UP;
    case 2:
      return LogisticsState.IN_TRANSIT;
    case 3:
      return LogisticsState.DELIVERED;
    case 4:
    case 5:
    case 6:
      return LogisticsState.PROBLEM;
    default:
      return LogisticsState.IN_TRANSIT;
  }
}

/**
 * 格式化轨迹条目供前端展示
 * @param {Array<{AcceptTime?: string, AcceptStation?: string}>} traces
 * @returns {Array<{time: string, station: string}>}
 */
function formatTracksForClient(traces) {
  if (!Array.isArray(traces)) {
    return [];
  }
  return traces.map((item) => ({
    time: String(item.AcceptTime || ""),
    station: String(item.AcceptStation || ""),
  }));
}

module.exports = {
  LogisticsState,
  LogisticsStateLabel,
  mapKdniaoRawState,
  formatTracksForClient,
};
