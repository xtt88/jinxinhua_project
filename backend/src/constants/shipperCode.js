/**
 * 快递鸟 ShipperCode 与支持快递公司列表（常量回退源）
 * 运行时列表优先读 MySQL `shippers` 表（见 scripts/create_shippers.sql）
 * @see https://www.kdniao.com/documents
 */

/**
 * 前端下拉框：显示 name，提交 code
 * requireCustomerName：快递鸟轨迹查询 CustomerName（寄件人尾号）必填
 * 当前：顺丰 SF、中通 ZTO、跨越 KYSY
 */
const SUPPORTED_SHIPPERS = [
  { code: "ZTO", name: "中通快递", requireCustomerName: true },
  { code: "STO", name: "申通快递", requireCustomerName: false },
  { code: "YTO", name: "圆通速递", requireCustomerName: false },
  { code: "YD", name: "韵达速递（快递）", requireCustomerName: false },
  { code: "YZPY", name: "邮政快递包裹", requireCustomerName: false },
  { code: "EMS", name: "EMS", requireCustomerName: false },
  { code: "SF", name: "顺丰速运", requireCustomerName: true },
  { code: "JD", name: "京东快递", requireCustomerName: false },
  { code: "JDKY", name: "京东快运", requireCustomerName: false },
  { code: "UC", name: "优速快递", requireCustomerName: false },
  { code: "DBL", name: "德邦快递", requireCustomerName: false },
  { code: "JTSD", name: "极兔速递", requireCustomerName: false },
  { code: "CNSD", name: "菜鸟速递", requireCustomerName: false },
  { code: "CNCY", name: "菜鸟橙运", requireCustomerName: false },
  { code: "DNWL", name: "丹鸟物流", requireCustomerName: false },
  { code: "KYSY", name: "跨越速运", requireCustomerName: true },
];

/** 由 SUPPORTED_SHIPPERS 派生，供校验逻辑引用 */
const SHIPPERS_REQUIRE_CUSTOMER_NAME = SUPPORTED_SHIPPERS.filter(
  (s) => s.requireCustomerName
).map((s) => s.code);

function normalizeShipperCode(code) {
  return String(code || "")
    .trim()
    .toUpperCase();
}

function isSupportedShipper(code) {
  const normalized = normalizeShipperCode(code);
  return SUPPORTED_SHIPPERS.some((s) => s.code === normalized);
}

function requiresCustomerName(code) {
  const normalized = normalizeShipperCode(code);
  const shipper = SUPPORTED_SHIPPERS.find((s) => s.code === normalized);
  return shipper ? shipper.requireCustomerName : false;
}

module.exports = {
  SUPPORTED_SHIPPERS,
  SHIPPERS_REQUIRE_CUSTOMER_NAME,
  normalizeShipperCode,
  isSupportedShipper,
  requiresCustomerName,
};
