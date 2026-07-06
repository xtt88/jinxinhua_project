/**
 * 订单/商品配送方式
 * 与 DB orders.express_way、products.express_way 一致
 */

const ExpressWay = {
  COURIER: 0, // 快递发货
  SELF: 1, // 自行配送
};

const EXPRESS_WAY_VALUES = Object.values(ExpressWay);

const ExpressWayLabel = {
  [ExpressWay.COURIER]: "快递发货",
  [ExpressWay.SELF]: "自行配送",
};

/** products.express_way 为 NULL 时的默认值（历史数据兼容） */
const DEFAULT_EXPRESS_WAY = ExpressWay.COURIER;

/**
 * 规范化 express_way（NULL / undefined → 默认快递发货）
 * @param {number|null|undefined} value
 * @returns {number}
 */
function normalizeExpressWay(value) {
  if (value === ExpressWay.COURIER || value === ExpressWay.SELF) {
    return value;
  }
  return DEFAULT_EXPRESS_WAY;
}

module.exports = {
  ExpressWay,
  EXPRESS_WAY_VALUES,
  ExpressWayLabel,
  DEFAULT_EXPRESS_WAY,
  normalizeExpressWay,
};
