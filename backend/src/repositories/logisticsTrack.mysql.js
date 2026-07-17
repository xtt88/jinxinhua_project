const { getPool } = require("../config/database");

function parseTracksJson(value) {
  if (value == null) {
    return null;
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "object") {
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

function formatRow(row) {
  if (!row) {
    return null;
  }
  return {
    ...row,
    tracks_json: parseTracksJson(row.tracks_json),
    is_subscribed: Number(row.is_subscribed) || 0,
    api_request_count: Number(row.api_request_count) || 0,
  };
}

async function findByOrderNo(orderNo) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT id, order_no, logistic_code, shipper_code, state, raw_state,
            last_update_time, tracks_json, api_request_count, is_subscribed,
            subscribe_time, error_message, created_at, updated_at
     FROM order_logistics_tracks
     WHERE order_no = ?
     LIMIT 1`,
    [orderNo]
  );
  return formatRow(rows[0] || null);
}

/**
 * C 端专用：仅读取 tracks_json，禁止依赖本表其他字段
 * @param {string} orderNo
 * @returns {Promise<{ tracks_json: Array|null }|null>}
 */
async function findTracksJsonByOrderNo(orderNo) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT tracks_json
     FROM order_logistics_tracks
     WHERE order_no = ?
     LIMIT 1`,
    [orderNo]
  );
  const row = rows[0];
  if (!row) {
    return null;
  }
  return { tracks_json: parseTracksJson(row.tracks_json) };
}

async function findByLogisticCode(logisticCode) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT id, order_no, logistic_code, shipper_code, state, raw_state,
            last_update_time, tracks_json, api_request_count, is_subscribed,
            subscribe_time, error_message, created_at, updated_at
     FROM order_logistics_tracks
     WHERE logistic_code = ?
     LIMIT 1`,
    [logisticCode]
  );
  return formatRow(rows[0] || null);
}

/**
 * 发货时初始化物流轨迹行
 * @param {{ order_no: string, logistic_code: string, shipper_code?: string|null }} data
 * @param {import('mysql2/promise').PoolConnection} [conn] 传入则参与外层事务
 */
async function createOnShip({ order_no, logistic_code, shipper_code }, conn) {
  const db = conn || getPool();
  await db.query(
    `INSERT INTO order_logistics_tracks
       (order_no, logistic_code, shipper_code, state, is_subscribed)
     VALUES (?, ?, ?, 0, 0)`,
    [order_no, logistic_code, shipper_code ?? null]
  );
  if (conn) {
    return {
      order_no,
      logistic_code,
      shipper_code: shipper_code ?? null,
      state: 0,
      is_subscribed: 0,
    };
  }
  return findByOrderNo(order_no);
}

/**
 * 事务内按 order_no 查询（用于发货去重）
 */
async function findByOrderNoWithConn(conn, orderNo) {
  const [rows] = await conn.query(
    `SELECT id, order_no, logistic_code, shipper_code, state, raw_state,
            last_update_time, tracks_json, api_request_count, is_subscribed,
            subscribe_time, error_message, created_at, updated_at
     FROM order_logistics_tracks
     WHERE order_no = ?
     LIMIT 1`,
    [orderNo]
  );
  return formatRow(rows[0] || null);
}

/**
 * 事务内更新物流关键字段
 */
async function updateShipFieldsWithConn(
  conn,
  orderNo,
  { logistic_code, shipper_code }
) {
  await conn.query(
    `UPDATE order_logistics_tracks
     SET logistic_code = ?, shipper_code = ?, state = 0, is_subscribed = 0,
         error_message = NULL
     WHERE order_no = ?`,
    [logistic_code, shipper_code ?? null, orderNo]
  );
}

async function updateByOrderNo(orderNo, patch) {
  const existing = await findByOrderNo(orderNo);
  if (!existing) {
    return null;
  }

  const fields = [];
  const params = [];

  const allowed = {
    logistic_code: "logistic_code",
    shipper_code: "shipper_code",
    state: "state",
    raw_state: "raw_state",
    last_update_time: "last_update_time",
    tracks_json: "tracks_json",
    is_subscribed: "is_subscribed",
    subscribe_time: "subscribe_time",
    error_message: "error_message",
    api_request_count: "api_request_count",
  };

  for (const [key, column] of Object.entries(allowed)) {
    if (patch[key] === undefined) {
      continue;
    }
    if (key === "tracks_json") {
      fields.push(`${column} = ?`);
      params.push(
        patch.tracks_json == null ? null : JSON.stringify(patch.tracks_json)
      );
    } else {
      fields.push(`${column} = ?`);
      params.push(patch[key]);
    }
  }

  if (fields.length === 0) {
    return existing;
  }

  params.push(orderNo);
  const pool = getPool();
  await pool.query(
    `UPDATE order_logistics_tracks SET ${fields.join(", ")} WHERE order_no = ?`,
    params
  );
  return findByOrderNo(orderNo);
}

async function incrementApiRequestCount(orderNo) {
  const pool = getPool();
  await pool.query(
    `UPDATE order_logistics_tracks
     SET api_request_count = api_request_count + 1
     WHERE order_no = ?`,
    [orderNo]
  );
}

module.exports = {
  findByOrderNo,
  findTracksJsonByOrderNo,
  findByLogisticCode,
  createOnShip,
  findByOrderNoWithConn,
  updateShipFieldsWithConn,
  updateByOrderNo,
  incrementApiRequestCount,
};
