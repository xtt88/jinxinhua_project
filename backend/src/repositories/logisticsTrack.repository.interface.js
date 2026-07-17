/**
 * order_logistics_tracks 仓储接口约定
 * @typedef {object} LogisticsTrackRecord
 * @property {number} [id]
 * @property {string} order_no
 * @property {string} logistic_code
 * @property {string|null} shipper_code
 * @property {number} state
 * @property {number|null} raw_state
 * @property {Date|string|null} last_update_time
 * @property {Array<{AcceptTime?: string, AcceptStation?: string}>|null} tracks_json
 * @property {number} api_request_count
 * @property {number} is_subscribed
 * @property {Date|string|null} subscribe_time
 * @property {string|null} error_message
 * @property {Date|string} [created_at]
 * @property {Date|string} [updated_at]
 */

/**
 * @typedef {object} LogisticsTrackRepository
 * @property {(orderNo: string) => Promise<LogisticsTrackRecord|null>} findByOrderNo
 * @property {(orderNo: string) => Promise<{tracks_json: Array|null}|null>} findTracksJsonByOrderNo
 * @property {(logisticCode: string) => Promise<LogisticsTrackRecord|null>} findByLogisticCode
 * @property {(payload: {order_no: string, logistic_code: string, shipper_code: string|null}) => Promise<LogisticsTrackRecord>} createOnShip
 * @property {(orderNo: string, patch: Partial<LogisticsTrackRecord>) => Promise<LogisticsTrackRecord|null>} updateByOrderNo
 * @property {(orderNo: string) => Promise<void>} incrementApiRequestCount
 */

module.exports = {};
