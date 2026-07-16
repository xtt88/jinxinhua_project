import request from "@/utils/request.js";
import { loadMockCart } from "@/utils/mock/trade-storage.js";
import { fetchProductDetail } from "@/utils/services/product.js";
import {
  fetchCartList,
  getCartItemStatus,
  resolveCoverImg,
} from "@/utils/services/cart.js";

/** 地址选择页回传 storage 键 */
export const ORDER_ADDRESS_SELECT_KEY = "order_confirm_selected_address_id";

function parseBody(res) {
  const raw = res.data;
  if (raw == null) return null;
  if (typeof raw === "object") return raw;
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

/**
 * 订单状态（与后端 orders.status 字符串 enum 一致）
 */
export const OrderStatus = {
  PENDING_PAY: "pending_pay",
  PENDING_SHIP: "pending_ship",
  PENDING_RECEIVE: "pending_receive",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  REFUNDING: "refunding",
  REFUNDED: "refunded",
};

/** @deprecated 兼容旧数字状态，读取时映射 */
const LEGACY_STATUS_MAP = {
  0: OrderStatus.PENDING_PAY,
  1: OrderStatus.PENDING_SHIP,
  2: OrderStatus.PENDING_RECEIVE,
  3: OrderStatus.COMPLETED,
  4: OrderStatus.CANCELLED,
  5: OrderStatus.REFUNDING,
  6: OrderStatus.REFUNDED,
};

export function normalizeOrderStatus(status) {
  if (status == null || status === "") return "";
  if (typeof status === "number" || /^\d+$/.test(String(status))) {
    return LEGACY_STATUS_MAP[Number(status)] || "";
  }
  return String(status);
}

/** 状态 Tab 配置 */
export const ORDER_STATUS_TABS = [
  { key: "all", label: "全部", statuses: null },
  {
    key: "pending_payment",
    label: "待付款",
    statuses: [OrderStatus.PENDING_PAY],
  },
  {
    key: "pending_ship",
    label: "待发货",
    statuses: [OrderStatus.PENDING_SHIP],
  },
  {
    key: "pending_receive",
    label: "待收货",
    statuses: [OrderStatus.PENDING_RECEIVE],
  },
  {
    key: "refund",
    label: "退款",
    statuses: [OrderStatus.REFUNDING, OrderStatus.REFUNDED],
  },
  {
    key: "closed",
    label: "已关闭",
    statuses: [OrderStatus.CANCELLED],
  },
];

/** 筛选弹窗可选状态 */
export const ORDER_FILTER_OPTIONS = [
  { value: OrderStatus.PENDING_PAY, label: "待付款" },
  { value: OrderStatus.PENDING_SHIP, label: "待发货" },
  { value: OrderStatus.PENDING_RECEIVE, label: "待收货" },
  { value: OrderStatus.COMPLETED, label: "交易成功" },
  { value: OrderStatus.CANCELLED, label: "交易关闭" },
  { value: OrderStatus.REFUNDING, label: "退款中" },
  { value: OrderStatus.REFUNDED, label: "已退款" },
];

/**
 * 订单状态展示文案
 * @param {string|number} status
 */
export function getOrderStatusLabel(status) {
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

/**
 * 解析商品快照封面图
 * @param {object} snap
 */
export function resolveProductSnapCover(snap) {
  if (!snap) return "";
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

/**
 * 商品完整标题
 * @param {object} snap
 */
export function resolveProductTitle(snap) {
  if (!snap) return "";
  const brand = snap.brand_name || "";
  const name = snap.product_name || snap.name || "";
  if (brand && name) return `${brand} ${name}`;
  return brand || name;
}

/**
 * SKU 规格展示文案
 * @param {object} item
 */
export function resolveSkuText(item) {
  const snap = item?.product_snap || {};
  if (snap.sku_label) {
    return snap.sku_label;
  }
  if (Array.isArray(snap.sku_specs) && snap.sku_specs.length > 0) {
    return snap.sku_specs.map((row) => `${row.key}: ${row.value}`).join(" | ");
  }
  const qty = Number(item?.quantity) || 1;
  return `数量: ${qty}`;
}

function normalizeOrderRow(raw) {
  const items = Array.isArray(raw.items) ? raw.items : [];
  const firstItem = items[0] || null;
  const snap = firstItem?.product_snap || null;
  const status = normalizeOrderStatus(raw.status);

  return {
    ...raw,
    status,
    items,
    first_item: firstItem,
    product_id: firstItem?.product_id || null,
    product_title: resolveProductTitle(snap) || raw.order_no || "订单",
    cover_img: resolveProductSnapCover(snap),
    sku_text: firstItem ? resolveSkuText(firstItem) : "",
    unit_price: firstItem?.unit_price ?? raw.pay_amount ?? raw.total_amount ?? 0,
    quantity: firstItem?.quantity ?? 1,
  };
}

/**
 * 将 Tab / 筛选条件解析为后端 status 查询串
 * 筛选优先于 Tab；多状态用逗号连接
 */
function resolveListStatusQuery({ tabKey, statusFilters } = {}) {
  if (Array.isArray(statusFilters) && statusFilters.length > 0) {
    return statusFilters.map(normalizeOrderStatus).filter(Boolean).join(",");
  }
  const tab = ORDER_STATUS_TABS.find((row) => row.key === tabKey);
  if (tab?.statuses?.length) {
    return tab.statuses.join(",");
  }
  return "";
}

/**
 * 获取订单列表（分页，走真实后端）
 * @param {{ page?: number, pageSize?: number, tabKey?: string, statusFilters?: string[], keyword?: string }} params
 */
export async function fetchOrderList(params = {}) {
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

  const data = await request({
    url: "/api/orders",
    method: "GET",
    data: query,
  }).then((res) => unwrap(res));

  return {
    list: (data?.list || []).map(normalizeOrderRow),
    total: Number(data?.total) || 0,
    page: Number(data?.page) || page,
    pageSize: Number(data?.pageSize) || pageSize,
  };
}

/**
 * 获取订单详情
 * @param {number} id
 */
export function fetchOrderDetail(id) {
  return request({
    url: `/api/orders/${id}`,
    method: "GET",
  }).then((res) => normalizeOrderRow(unwrap(res)));
}

/** 最近一次拉取的地址列表（供订单预览解析默认地址） */
let addressCache = [];

/**
 * 获取收货地址列表
 */
export async function fetchAddressList() {
  const list = await request({
    url: "/api/user/addresses",
    method: "GET",
  }).then((res) => unwrap(res));

  addressCache = Array.isArray(list) ? list.map((row) => ({ ...row })) : [];
  return addressCache.map((row) => ({ ...row }));
}

/**
 * 新增收货地址
 * @param {{ name: string, phone: string, province: string, city: string, district: string, detail: string, is_default?: boolean }} payload
 */
export async function createAddress(payload) {
  const created = await request({
    url: "/api/user/addresses",
    method: "POST",
    data: payload,
  }).then((res) => unwrap(res));

  await fetchAddressList();
  return created;
}

/**
 * 更新收货地址
 * @param {number} id
 * @param {{ name: string, phone: string, province: string, city: string, district: string, detail: string, is_default?: boolean }} payload
 */
export async function updateAddress(id, payload) {
  const updated = await request({
    url: `/api/user/addresses/${id}`,
    method: "PUT",
    data: payload,
  }).then((res) => unwrap(res));

  await fetchAddressList();
  return updated;
}

/**
 * 将指定地址设为默认
 * @param {number} id
 */
export async function setDefaultAddress(id) {
  const updated = await request({
    url: `/api/user/addresses/${id}/default`,
    method: "PUT",
  }).then((res) => unwrap(res));

  await fetchAddressList();
  return updated;
}

function resolveAddressById(addressId) {
  if (!addressId) return null;
  return addressCache.find((row) => row.id === Number(addressId)) || null;
}

function resolveDefaultAddress() {
  return addressCache.find((row) => row.is_default) || addressCache[0] || null;
}

const DEFAULT_SHOP = {
  id: 1,
  name: "精品3C数码馆",
};

/**
 * 手机号脱敏
 * @param {string} phone
 */
export function maskPhone(phone) {
  const str = String(phone || "");
  if (str.length < 7) return str;
  return str.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2");
}

/**
 * 拼接完整收货地址
 * @param {object} address
 */
export function buildFullAddress(address) {
  if (!address) return "";
  return [address.province, address.city, address.district, address.detail]
    .filter(Boolean)
    .join("");
}

/**
 * SKU 规格展示文案
 * @param {object} sku
 */
export function buildSkuLabel(sku) {
  if (!sku?.attributes || typeof sku.attributes !== "object") {
    return "";
  }
  return Object.entries(sku.attributes)
    .map(([key, value]) => `${key}: ${value}`)
    .join(" | ");
}

function normalizePreviewItemFromCart(cartItem) {
  // 售价取购物车/SKU 真实单价；products.sales_count 为销量字段，非折扣率
  const payUnitPrice = Number(cartItem.min_price) || 0;
  const quantity = Math.max(1, Number(cartItem.quantity) || 1);

  return {
    product_id: cartItem.product_id,
    sku_id: cartItem.sku_id ?? null,
    cart_id: cartItem.id,
    quantity,
    title: resolveProductTitle({
      brand_name: cartItem.brand_name,
      product_name: cartItem.product_name,
    }),
    cover_img: cartItem.cover_img || resolveCoverImg(cartItem) || "",
    sku_label: cartItem.sku_label || "",
    original_unit_price: payUnitPrice,
    pay_unit_price: payUnitPrice,
    original_subtotal: payUnitPrice * quantity,
    pay_subtotal: payUnitPrice * quantity,
  };
}

function buildPreviewResult(items, addressId, shippingHours = 1) {
  const freight = 0;
  const totalAmount = items.reduce((sum, row) => sum + row.original_subtotal, 0);
  const paySubtotal = items.reduce((sum, row) => sum + row.pay_subtotal, 0);
  const payAmount = paySubtotal + freight;
  // 无独立促销字段时折扣为 0，避免硬编码「不明优惠」
  const discount = Math.max(0, totalAmount - paySubtotal);
  const totalQuantity = items.reduce((sum, row) => sum + row.quantity, 0);
  const address = resolveAddressById(addressId) || resolveDefaultAddress();

  return {
    address,
    shop: {
      ...DEFAULT_SHOP,
    },
    items,
    delivery: {
      type: "快递 免邮",
      eta_text: `预计${shippingHours}小时内发货`,
      eta_hours: shippingHours,
    },
    price: {
      total_amount: totalAmount,
      freight,
      discount,
      pay_amount: payAmount,
    },
    total_quantity: totalQuantity,
  };
}

async function fetchOrderPreviewFromCart(cartIds, addressId) {
  const ids = (Array.isArray(cartIds) ? cartIds : [])
    .map(Number)
    .filter(Boolean);
  if (ids.length === 0) {
    return Promise.reject(new Error("缺少购物车商品"));
  }

  const list = await fetchCartList();
  const idSet = new Set(ids);
  const cartItems = list.filter((row) => idSet.has(row.id));

  if (cartItems.length === 0) {
    return Promise.reject(new Error("购物车商品不存在"));
  }
  if (cartItems.length !== ids.length) {
    return Promise.reject(new Error("部分购物车商品已失效"));
  }

  for (const item of cartItems) {
    if (getCartItemStatus(item) !== "normal") {
      const name = item.product_name || "商品";
      return Promise.reject(new Error(`${name} 不可购买`));
    }
  }

  const items = cartItems.map((cartItem) => ({
    ...normalizePreviewItemFromCart(cartItem),
    cart_id: cartItem.id,
  }));

  return buildPreviewResult(items, addressId, 1);
}

function normalizePreviewItem(product, sku, quantity) {
  // 售价取 SKU/商品真实单价；sales_count 为销量，不参与折扣计算
  const payUnitPrice = Number(sku?.price ?? product.min_price) || 0;
  const coverImages = Array.isArray(sku?.images) && sku.images.length > 0
    ? sku.images
    : Array.isArray(product.cover_images) && product.cover_images.length > 0
      ? product.cover_images
      : Array.isArray(product.main_images)
        ? product.main_images
        : [];

  return {
    product_id: product.id,
    sku_id: sku?.id ?? null,
    quantity,
    title: resolveProductTitle({
      brand_name: product.brand_name,
      product_name: product.product_name,
    }),
    cover_img: coverImages[0] || "",
    sku_label: buildSkuLabel(sku),
    original_unit_price: payUnitPrice,
    pay_unit_price: payUnitPrice,
    original_subtotal: payUnitPrice * quantity,
    pay_subtotal: payUnitPrice * quantity,
  };
}

/**
 * 由购物车项直接构建订单预览（不再二次请求购物车/商品接口）
 * @param {Array<object>} cartItems
 * @param {number|null} addressId
 */
export function buildOrderPreviewFromCartItems(cartItems, addressId = null) {
  const items = cartItems.map((row) => normalizePreviewItemFromCart(row));
  return buildPreviewResult(items, addressId, 1);
}

/**
 * 订单预生成（确认页初始化）
 * @param {{ product_id?: number, sku_id?: number, num?: number, quantity?: number, address_id?: number, cart_ids?: number[] }} params
 */
export async function fetchOrderPreview(params = {}) {
  // return request({
  //   url: "/api/orders/preview",
  //   method: "POST",
  //   data: params,
  // }).then((res) => unwrap(res));

  const addressId = params.address_id != null ? Number(params.address_id) : null;
  const cartIds = Array.isArray(params.cart_ids)
    ? params.cart_ids
    : params.cart_ids
      ? String(params.cart_ids)
          .split(",")
          .map(Number)
          .filter(Boolean)
      : [];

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

  const product = await fetchProductDetail(productId);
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

function findCartItemForOrderRow(cartItems, row) {
  if (row.cart_id != null) {
    return cartItems.find((item) => item.id === Number(row.cart_id)) || null;
  }
  const productId = Number(row.product_id);
  const skuId = row.sku_id != null ? Number(row.sku_id) : null;
  return (
    cartItems.find(
      (item) =>
        item.product_id === productId &&
        (item.sku_id ?? null) === (skuId ?? null)
    ) || null
  );
}

function buildProductSnapFromSources(previewRow, cartItem) {
  if (!cartItem) {
    const titleParts = (previewRow.title || "").split(" ");
    return {
      brand_name: titleParts[0] || "",
      product_name: titleParts.slice(1).join(" ") || previewRow.title || "",
      min_price: previewRow.pay_unit_price,
      main_images: previewRow.cover_img ? [previewRow.cover_img] : [],
      sku_label: previewRow.sku_label || "",
    };
  }
  return {
    brand_name: cartItem.brand_name || "",
    product_name: cartItem.product_name || previewRow.title || "",
    min_price: previewRow.pay_unit_price,
    main_images: cartItem.main_images?.length
      ? cartItem.main_images
      : previewRow.cover_img
        ? [previewRow.cover_img]
        : [],
    sku_label: previewRow.sku_label || cartItem.sku_label || "",
  };
}

function buildOrderPreviewFromPayloadItems(orderItems, addressId) {
  const cartItems = loadMockCart();
  const matchedCartItems = orderItems.map((row) => {
    const cartItem = findCartItemForOrderRow(cartItems, row);
    if (!cartItem) {
      throw new Error("订单商品必须来自购物车");
    }
    return cartItem;
  });
  return buildOrderPreviewFromCartItems(matchedCartItems, addressId);
}

/**
 * 创建订单（写入真实后端）
 * @param {{ address_id?: number, address_snap?: object, remark?: string, items: Array<{ product_id: number, sku_id?: number, quantity: number, cart_id?: number }> }} payload
 */
export async function createOrder(payload) {
  const items = Array.isArray(payload.items) ? payload.items : [];
  if (items.length === 0) {
    return Promise.reject(new Error("订单商品不能为空"));
  }

  const order = await request({
    url: "/api/orders",
    method: "POST",
    data: {
      address_id: payload.address_id ?? null,
      address_snap: payload.address_snap ?? null,
      remark: payload.remark ?? null,
      items: items.map((row) => ({
        product_id: row.product_id,
        sku_id: row.sku_id,
        quantity: row.quantity,
      })),
    },
  }).then((res) => unwrap(res));

  return normalizeOrderRow(order);
}

/**
 * 发起订单支付
 * 测试阶段：不调微信，直接模拟 pay-notify 成功，订单 → pending_ship
 * @param {number} orderId
 * @param {string} [orderNo]
 */
export async function payOrder(orderId, orderNo) {
  let resolvedOrderNo = orderNo ? String(orderNo) : "";
  if (!resolvedOrderNo) {
    const detail = await fetchOrderDetail(orderId);
    resolvedOrderNo = detail.order_no;
  }
  if (!resolvedOrderNo) {
    return Promise.reject(new Error("缺少订单号，无法模拟支付"));
  }

  const res = await request({
    url: "/api/orders/pay-notify",
    method: "POST",
    skipAuth: true,
    data: {
      out_trade_no: resolvedOrderNo,
      transaction_id: `TEST${Date.now()}`,
    },
  });

  const body = parseBody(res);
  // 支付回调出参与业务接口不同：{ code: "SUCCESS" }
  const ok =
    res.statusCode >= 200 &&
    res.statusCode < 300 &&
    (!body ||
      body.code === "SUCCESS" ||
      body.code === 0 ||
      body.code === undefined);

  if (!ok) {
    const msg = body?.message || body?.msg || "模拟支付失败";
    return Promise.reject(new Error(msg));
  }

  return {
    order_id: Number(orderId),
    order_no: resolvedOrderNo,
    status: OrderStatus.PENDING_SHIP,
  };
}
