/** @type {import('./logisticsTrack.repository.interface').LogisticsTrackRecord} */

const store = new Map();

function clone(record) {
  if (!record) {
    return null;
  }
  return {
    ...record,
    tracks_json: record.tracks_json
      ? record.tracks_json.map((item) => ({ ...item }))
      : null,
  };
}

function parseTracksJson(value) {
  if (value == null) {
    return null;
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return null;
}

async function findByOrderNo(orderNo) {
  return clone(store.get(orderNo) || null);
}

/** C 端专用：仅返回 tracks_json */
async function findTracksJsonByOrderNo(orderNo) {
  const record = store.get(orderNo);
  if (!record) {
    return null;
  }
  return {
    tracks_json: record.tracks_json
      ? record.tracks_json.map((item) => ({ ...item }))
      : null,
  };
}

async function findByLogisticCode(logisticCode) {
  for (const record of store.values()) {
    if (record.logistic_code === logisticCode) {
      return clone(record);
    }
  }
  return null;
}

async function createOnShip({ order_no, logistic_code, shipper_code }) {
  const now = new Date();
  const record = {
    id: store.size + 1,
    order_no,
    logistic_code,
    shipper_code: shipper_code ?? null,
    state: 0,
    raw_state: null,
    last_update_time: null,
    tracks_json: null,
    api_request_count: 0,
    is_subscribed: 0,
    subscribe_time: null,
    error_message: null,
    created_at: now,
    updated_at: now,
  };
  store.set(order_no, record);
  return clone(record);
}

async function updateByOrderNo(orderNo, patch) {
  const existing = store.get(orderNo);
  if (!existing) {
    return null;
  }

  if (patch.tracks_json !== undefined) {
    existing.tracks_json = parseTracksJson(patch.tracks_json);
  }

  const scalarFields = [
    "logistic_code",
    "shipper_code",
    "state",
    "raw_state",
    "last_update_time",
    "is_subscribed",
    "subscribe_time",
    "error_message",
    "api_request_count",
  ];

  for (const field of scalarFields) {
    if (patch[field] !== undefined) {
      existing[field] = patch[field];
    }
  }

  existing.updated_at = new Date();
  return clone(existing);
}

async function incrementApiRequestCount(orderNo) {
  const existing = store.get(orderNo);
  if (!existing) {
    return;
  }
  existing.api_request_count = (existing.api_request_count || 0) + 1;
  existing.updated_at = new Date();
}

/** 测试用：清空内存存储 */
function __resetForTests() {
  store.clear();
}

module.exports = {
  findByOrderNo,
  findTracksJsonByOrderNo,
  findByLogisticCode,
  createOnShip,
  updateByOrderNo,
  incrementApiRequestCount,
  __resetForTests,
};
