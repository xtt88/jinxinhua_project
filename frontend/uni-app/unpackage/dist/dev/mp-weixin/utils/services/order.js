"use strict";
const utils_request = require("../request.js");
require("../mock/trade-storage.js");
const utils_services_product = require("./product.js");
const utils_services_cart = require("./cart.js");
const ORDER_ADDRESS_SELECT_KEY = "order_confirm_selected_address_id";
function parseBody(res) {
  const raw = res.data;
  if (raw == null)
    return null;
  if (typeof raw === "object")
    return raw;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return null;
}
function unwrap(res) {
  const body = parseBody(res);
  if (!body || body.code !== 0) {
    const msg = body && body.msg ? body.msg : "请求失败";
    throw new Error(msg);
  }
  return body.data;
}
const OrderStatus = {
  PENDING_PAY: "pending_pay",
  PENDING_SHIP: "pending_ship",
  PENDING_RECEIVE: "pending_receive",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  REFUNDING: "refunding",
  REFUNDED: "refunded"
};
const LEGACY_STATUS_MAP = {
  0: OrderStatus.PENDING_PAY,
  1: OrderStatus.PENDING_SHIP,
  2: OrderStatus.PENDING_RECEIVE,
  3: OrderStatus.COMPLETED,
  4: OrderStatus.CANCELLED,
  5: OrderStatus.REFUNDING,
  6: OrderStatus.REFUNDED
};
function normalizeOrderStatus(status) {
  if (status == null || status === "")
    return "";
  if (typeof status === "number" || /^\d+$/.test(String(status))) {
    return LEGACY_STATUS_MAP[Number(status)] || "";
  }
  return String(status);
}
const ORDER_STATUS_TABS = [
  { key: "all", label: "全部", statuses: null },
  {
    key: "pending_payment",
    label: "待付款",
    statuses: [OrderStatus.PENDING_PAY]
  },
  {
    key: "pending_ship",
    label: "待发货",
    statuses: [OrderStatus.PENDING_SHIP]
  },
  {
    key: "pending_receive",
    label: "待收货",
    statuses: [OrderStatus.PENDING_RECEIVE]
  },
  {
    key: "refund",
    label: "退款",
    statuses: [OrderStatus.REFUNDING, OrderStatus.REFUNDED]
  },
  {
    key: "closed",
    label: "已关闭",
    statuses: [OrderStatus.CANCELLED]
  }
];
const ORDER_FILTER_OPTIONS = [
  { value: OrderStatus.PENDING_PAY, label: "待付款" },
  { value: OrderStatus.PENDING_SHIP, label: "待发货" },
  { value: OrderStatus.PENDING_RECEIVE, label: "待收货" },
  { value: OrderStatus.COMPLETED, label: "交易成功" },
  { value: OrderStatus.CANCELLED, label: "交易关闭" },
  { value: OrderStatus.REFUNDING, label: "退款中" },
  { value: OrderStatus.REFUNDED, label: "已退款" }
];
function getOrderStatusLabel(status) {
  switch (normalizeOrderStatus(status)) {
    case OrderStatus.PENDING_PAY:
      return "待付款";
    case OrderStatus.PENDING_SHIP:
      return "待发货";
    case OrderStatus.PENDING_RECEIVE:
      return "待收货";
    case OrderStatus.COMPLETED:
      return "交易成功";
    case OrderStatus.CANCELLED:
      return "交易关闭";
    case OrderStatus.REFUNDING:
      return "退款中";
    case OrderStatus.REFUNDED:
      return "已退款";
    default:
      return "未知";
  }
}
function resolveProductSnapCover(snap) {
  if (!snap)
    return "";
  const images = snap.main_images;
  if (Array.isArray(images) && images.length > 0) {
    return images[0];
  }
  if (typeof images === "string" && images) {
    try {
      const parsed = JSON.parse(images);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed[0];
      }
    } catch {
      return images;
    }
  }
  return "";
}
function resolveProductTitle(snap) {
  if (!snap)
    return "";
  const brand = snap.brand_name || "";
  const name = snap.product_name || snap.name || "";
  if (brand && name)
    return `${brand} ${name}`;
  return brand || name;
}
function resolveSkuText(item) {
  const snap = (item == null ? void 0 : item.product_snap) || {};
  if (snap.sku_label) {
    return snap.sku_label;
  }
  if (Array.isArray(snap.sku_specs) && snap.sku_specs.length > 0) {
    return snap.sku_specs.map((row) => `${row.key}: ${row.value}`).join(" | ");
  }
  const qty = Number(item == null ? void 0 : item.quantity) || 1;
  return `数量: ${qty}`;
}
function normalizeOrderRow(raw) {
  const items = Array.isArray(raw.items) ? raw.items : [];
  const firstItem = items[0] || null;
  const snap = (firstItem == null ? void 0 : firstItem.product_snap) || null;
  const status = normalizeOrderStatus(raw.status);
  return {
    ...raw,
    status,
    items,
    first_item: firstItem,
    product_id: (firstItem == null ? void 0 : firstItem.product_id) || null,
    product_title: resolveProductTitle(snap) || raw.order_no || "订单",
    cover_img: resolveProductSnapCover(snap),
    sku_text: firstItem ? resolveSkuText(firstItem) : "",
    unit_price: (firstItem == null ? void 0 : firstItem.unit_price) ?? raw.pay_amount ?? raw.total_amount ?? 0,
    quantity: (firstItem == null ? void 0 : firstItem.quantity) ?? 1
  };
}
function resolveListStatusQuery({ tabKey, statusFilters } = {}) {
  var _a;
  if (Array.isArray(statusFilters) && statusFilters.length > 0) {
    return statusFilters.map(normalizeOrderStatus).filter(Boolean).join(",");
  }
  const tab = ORDER_STATUS_TABS.find((row) => row.key === tabKey);
  if ((_a = tab == null ? void 0 : tab.statuses) == null ? void 0 : _a.length) {
    return tab.statuses.join(",");
  }
  return "";
}
async function fetchOrderList(params = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(20, Math.max(1, Number(params.pageSize) || 20));
  const status = resolveListStatusQuery(params);
  const keyword = (params.keyword || "").trim();
  const query = { page, pageSize };
  if (status) {
    query.status = status;
  }
  if (keyword) {
    query.keyword = keyword;
  }
  const data = await utils_request.request({
    url: "/api/orders",
    method: "GET",
    data: query
  }).then((res) => unwrap(res));
  return {
    list: ((data == null ? void 0 : data.list) || []).map(normalizeOrderRow),
    total: Number(data == null ? void 0 : data.total) || 0,
    page: Number(data == null ? void 0 : data.page) || page,
    pageSize: Number(data == null ? void 0 : data.pageSize) || pageSize
  };
}
function fetchOrderDetail(id) {
  return utils_request.request({
    url: `/api/orders/${id}`,
    method: "GET"
  }).then((res) => normalizeOrderRow(unwrap(res)));
}
let addressCache = [];
async function fetchAddressList() {
  const list = await utils_request.request({
    url: "/api/user/addresses",
    method: "GET"
  }).then((res) => unwrap(res));
  addressCache = Array.isArray(list) ? list.map((row) => ({ ...row })) : [];
  return addressCache.map((row) => ({ ...row }));
}
async function createAddress(payload) {
  const created = await utils_request.request({
    url: "/api/user/addresses",
    method: "POST",
    data: payload
  }).then((res) => unwrap(res));
  await fetchAddressList();
  return created;
}
async function updateAddress(id, payload) {
  const updated = await utils_request.request({
    url: `/api/user/addresses/${id}`,
    method: "PUT",
    data: payload
  }).then((res) => unwrap(res));
  await fetchAddressList();
  return updated;
}
function resolveAddressById(addressId) {
  if (!addressId)
    return null;
  return addressCache.find((row) => row.id === Number(addressId)) || null;
}
function resolveDefaultAddress() {
  return addressCache.find((row) => row.is_default) || addressCache[0] || null;
}
const DEFAULT_SHOP = {
  id: 1,
  name: "精品3C数码馆"
};
function maskPhone(phone) {
  const str = String(phone || "");
  if (str.length < 7)
    return str;
  return str.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2");
}
function buildFullAddress(address) {
  if (!address)
    return "";
  return [address.province, address.city, address.district, address.detail].filter(Boolean).join("");
}
function buildSkuLabel(sku) {
  if (!(sku == null ? void 0 : sku.attributes) || typeof sku.attributes !== "object") {
    return "";
  }
  return Object.entries(sku.attributes).map(([key, value]) => `${key}: ${value}`).join(" | ");
}
function normalizePreviewItemFromCart(cartItem) {
  const payUnitPrice = Number(cartItem.min_price) || 0;
  const quantity = Math.max(1, Number(cartItem.quantity) || 1);
  return {
    product_id: cartItem.product_id,
    sku_id: cartItem.sku_id ?? null,
    cart_id: cartItem.id,
    quantity,
    title: resolveProductTitle({
      brand_name: cartItem.brand_name,
      product_name: cartItem.product_name
    }),
    cover_img: cartItem.cover_img || utils_services_cart.resolveCoverImg(cartItem) || "",
    sku_label: cartItem.sku_label || "",
    original_unit_price: payUnitPrice,
    pay_unit_price: payUnitPrice,
    original_subtotal: payUnitPrice * quantity,
    pay_subtotal: payUnitPrice * quantity
  };
}
function buildPreviewResult(items, addressId, shippingHours = 1) {
  const freight = 0;
  const totalAmount = items.reduce((sum, row) => sum + row.original_subtotal, 0);
  const paySubtotal = items.reduce((sum, row) => sum + row.pay_subtotal, 0);
  const payAmount = paySubtotal + freight;
  const discount = Math.max(0, totalAmount - paySubtotal);
  const totalQuantity = items.reduce((sum, row) => sum + row.quantity, 0);
  const address = resolveAddressById(addressId) || resolveDefaultAddress();
  return {
    address,
    shop: {
      ...DEFAULT_SHOP
    },
    items,
    delivery: {
      type: "快递 免邮",
      eta_text: `预计${shippingHours}小时内发货`,
      eta_hours: shippingHours
    },
    price: {
      total_amount: totalAmount,
      freight,
      discount,
      pay_amount: payAmount
    },
    total_quantity: totalQuantity
  };
}
async function fetchOrderPreviewFromCart(cartIds, addressId) {
  const ids = (Array.isArray(cartIds) ? cartIds : []).map(Number).filter(Boolean);
  if (ids.length === 0) {
    return Promise.reject(new Error("缺少购物车商品"));
  }
  const list = await utils_services_cart.fetchCartList();
  const idSet = new Set(ids);
  const cartItems = list.filter((row) => idSet.has(row.id));
  if (cartItems.length === 0) {
    return Promise.reject(new Error("购物车商品不存在"));
  }
  if (cartItems.length !== ids.length) {
    return Promise.reject(new Error("部分购物车商品已失效"));
  }
  for (const item of cartItems) {
    if (utils_services_cart.getCartItemStatus(item) !== "normal") {
      const name = item.product_name || "商品";
      return Promise.reject(new Error(`${name} 不可购买`));
    }
  }
  const items = cartItems.map((cartItem) => ({
    ...normalizePreviewItemFromCart(cartItem),
    cart_id: cartItem.id
  }));
  return buildPreviewResult(items, addressId, 1);
}
function normalizePreviewItem(product, sku, quantity) {
  const payUnitPrice = Number((sku == null ? void 0 : sku.price) ?? product.min_price) || 0;
  const coverImages = Array.isArray(sku == null ? void 0 : sku.images) && sku.images.length > 0 ? sku.images : Array.isArray(product.cover_images) && product.cover_images.length > 0 ? product.cover_images : Array.isArray(product.main_images) ? product.main_images : [];
  return {
    product_id: product.id,
    sku_id: (sku == null ? void 0 : sku.id) ?? null,
    quantity,
    title: resolveProductTitle({
      brand_name: product.brand_name,
      product_name: product.product_name
    }),
    cover_img: coverImages[0] || "",
    sku_label: buildSkuLabel(sku),
    original_unit_price: payUnitPrice,
    pay_unit_price: payUnitPrice,
    original_subtotal: payUnitPrice * quantity,
    pay_subtotal: payUnitPrice * quantity
  };
}
function buildOrderPreviewFromCartItems(cartItems, addressId = null) {
  const items = cartItems.map((row) => normalizePreviewItemFromCart(row));
  return buildPreviewResult(items, addressId, 1);
}
async function fetchOrderPreview(params = {}) {
  const addressId = params.address_id != null ? Number(params.address_id) : null;
  const cartIds = Array.isArray(params.cart_ids) ? params.cart_ids : params.cart_ids ? String(params.cart_ids).split(",").map(Number).filter(Boolean) : [];
  await new Promise((resolve) => setTimeout(resolve, 280));
  if (addressCache.length === 0) {
    await fetchAddressList().catch(() => {
      addressCache = [];
    });
  }
  if (cartIds.length > 0) {
    return fetchOrderPreviewFromCart(cartIds, addressId);
  }
  const productId = Number(params.product_id);
  const skuId = Number(params.sku_id);
  const quantity = Math.max(1, Number(params.num ?? params.quantity) || 1);
  if (!productId) {
    return Promise.reject(new Error("缺少商品 ID"));
  }
  const product = await utils_services_product.fetchProductDetail(productId);
  const skus = Array.isArray(product.skus) ? product.skus : [];
  const sku = skuId ? skus.find((row) => row.id === skuId) : skus[0];
  if (skuId && !sku) {
    return Promise.reject(new Error("所选规格不存在"));
  }
  if (sku && sku.stock <= 0) {
    return Promise.reject(new Error("所选规格缺货"));
  }
  const item = normalizePreviewItem(product, sku, quantity);
  const shippingHours = Number(product.shipping_hours) || 1;
  return buildPreviewResult([item], addressId, shippingHours);
}
async function createOrder(payload) {
  const items = Array.isArray(payload.items) ? payload.items : [];
  if (items.length === 0) {
    return Promise.reject(new Error("订单商品不能为空"));
  }
  const order = await utils_request.request({
    url: "/api/orders",
    method: "POST",
    data: {
      address_id: payload.address_id ?? null,
      address_snap: payload.address_snap ?? null,
      remark: payload.remark ?? null,
      items: items.map((row) => ({
        product_id: row.product_id,
        sku_id: row.sku_id,
        quantity: row.quantity
      }))
    }
  }).then((res) => unwrap(res));
  return normalizeOrderRow(order);
}
async function payOrder(orderId, orderNo) {
  let resolvedOrderNo = orderNo ? String(orderNo) : "";
  if (!resolvedOrderNo) {
    const detail = await fetchOrderDetail(orderId);
    resolvedOrderNo = detail.order_no;
  }
  if (!resolvedOrderNo) {
    return Promise.reject(new Error("缺少订单号，无法模拟支付"));
  }
  const res = await utils_request.request({
    url: "/api/orders/pay-notify",
    method: "POST",
    skipAuth: true,
    data: {
      out_trade_no: resolvedOrderNo,
      transaction_id: `TEST${Date.now()}`
    }
  });
  const body = parseBody(res);
  const ok = res.statusCode >= 200 && res.statusCode < 300 && (!body || body.code === "SUCCESS" || body.code === 0 || body.code === void 0);
  if (!ok) {
    const msg = (body == null ? void 0 : body.message) || (body == null ? void 0 : body.msg) || "模拟支付失败";
    return Promise.reject(new Error(msg));
  }
  return {
    order_id: Number(orderId),
    order_no: resolvedOrderNo,
    status: OrderStatus.PENDING_SHIP
  };
}
exports.ORDER_ADDRESS_SELECT_KEY = ORDER_ADDRESS_SELECT_KEY;
exports.ORDER_FILTER_OPTIONS = ORDER_FILTER_OPTIONS;
exports.ORDER_STATUS_TABS = ORDER_STATUS_TABS;
exports.OrderStatus = OrderStatus;
exports.buildFullAddress = buildFullAddress;
exports.buildOrderPreviewFromCartItems = buildOrderPreviewFromCartItems;
exports.createAddress = createAddress;
exports.createOrder = createOrder;
exports.fetchAddressList = fetchAddressList;
exports.fetchOrderList = fetchOrderList;
exports.fetchOrderPreview = fetchOrderPreview;
exports.getOrderStatusLabel = getOrderStatusLabel;
exports.maskPhone = maskPhone;
exports.normalizeOrderStatus = normalizeOrderStatus;
exports.payOrder = payOrder;
exports.updateAddress = updateAddress;
