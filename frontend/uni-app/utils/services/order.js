import request from "@/utils/request.js";
import { loadMockOrders, saveMockOrders, loadMockCart } from "@/utils/mock/trade-storage.js";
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

/** 订单状态常量 */
export const OrderStatus = {
  PENDING_PAYMENT: 0,
  PAID: 1,
  SHIPPED: 2,
  COMPLETED: 3,
  CANCELLED: 4,
  REFUNDING: 5,
  REFUNDED: 6,
};

/** 状态 Tab 配置 */
export const ORDER_STATUS_TABS = [
  { key: "all", label: "全部", statuses: null },
  {
    key: "pending_payment",
    label: "待付款",
    statuses: [OrderStatus.PENDING_PAYMENT],
  },
  { key: "pending_ship", label: "待发货", statuses: [OrderStatus.PAID] },
  { key: "pending_receive", label: "待收货", statuses: [OrderStatus.SHIPPED] },
  {
    key: "refund",
    label: "退款",
    statuses: [OrderStatus.REFUNDING, OrderStatus.REFUNDED],
  },
  { key: "closed", label: "已关闭", statuses: [OrderStatus.CANCELLED] },
];

/** 筛选弹窗可选状态 */
export const ORDER_FILTER_OPTIONS = [
  { value: OrderStatus.PENDING_PAYMENT, label: "待付款" },
  { value: OrderStatus.PAID, label: "待发货" },
  { value: OrderStatus.SHIPPED, label: "待收货" },
  { value: OrderStatus.COMPLETED, label: "交易成功" },
  { value: OrderStatus.CANCELLED, label: "交易关闭" },
  { value: OrderStatus.REFUNDING, label: "退款中" },
  { value: OrderStatus.REFUNDED, label: "已退款" },
];

/**
 * 订单状态展示文案
 * @param {number} status
 */
export function getOrderStatusLabel(status) {
  switch (Number(status)) {
    case OrderStatus.PENDING_PAYMENT:
      return "待付款";
    case OrderStatus.PAID:
      return "待发货";
    case OrderStatus.SHIPPED:
      return "待收货";
    case OrderStatus.COMPLETED:
      return "交易成功";
    case OrderStatus.CANCELLED:
      return "交易关闭";
    case OrderStatus.REFUNDING:
    case OrderStatus.REFUNDED:
      return "退款";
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

  return {
    ...raw,
    items,
    first_item: firstItem,
    product_id: firstItem?.product_id || null,
    product_title: resolveProductTitle(snap),
    cover_img: resolveProductSnapCover(snap),
    sku_text: firstItem ? resolveSkuText(firstItem) : "",
    unit_price: firstItem?.unit_price ?? raw.pay_amount ?? raw.total_amount ?? 0,
    quantity: firstItem?.quantity ?? 1,
  };
}

function filterOrders(list, { tabKey, statusFilters, keyword }) {
  let result = [...list];

  const tab = ORDER_STATUS_TABS.find((row) => row.key === tabKey);
  if (tab?.statuses) {
    result = result.filter((row) => tab.statuses.includes(Number(row.status)));
  }

  if (Array.isArray(statusFilters) && statusFilters.length > 0) {
    const set = new Set(statusFilters.map(Number));
    result = result.filter((row) => set.has(Number(row.status)));
  }

  const kw = (keyword || "").trim().toLowerCase();
  if (kw) {
    result = result.filter((row) => {
      const title = (row.product_title || "").toLowerCase();
      const orderNo = (row.order_no || "").toLowerCase();
      return title.includes(kw) || orderNo.includes(kw);
    });
  }

  return result;
}

function paginate(list, page, pageSize) {
  const start = (page - 1) * pageSize;
  const slice = list.slice(start, start + pageSize);
  return {
    list: slice.map(normalizeOrderRow),
    total: list.length,
    page,
    pageSize,
  };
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

/**
 * 获取订单列表（分页）
 * @param {{ page?: number, pageSize?: number, tabKey?: string, statusFilters?: number[], keyword?: string }} params
 */
export async function fetchOrderList(params = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(20, Math.max(1, Number(params.pageSize) || 20));
  const tabKey = params.tabKey || "all";
  const statusFilters = params.statusFilters || [];
  const keyword = params.keyword || "";

  // TODO: 后端支持 status / keyword 查询后改为服务端筛选
  // return request({
  //   url: "/api/orders",
  //   method: "GET",
  //   data: { page, pageSize, status, keyword },
  // }).then((res) => {
  //   const data = unwrap(res);
  //   return {
  //     ...data,
  //     list: (data.list || []).map(normalizeOrderRow),
  //   };
  // });

  await new Promise((resolve) => setTimeout(resolve, 280));

  const mockOrders = loadMockOrders();
  const filtered = filterOrders(mockOrders, { tabKey, statusFilters, keyword });
  return paginate(filtered, page, pageSize);
}

/**
 * 获取订单详情
 * @param {number} id
 */
export function fetchOrderDetail(id) {
  // return request({
  //   url: `/api/orders/${id}`,
  //   method: "GET",
  // }).then((res) => normalizeOrderRow(unwrap(res)));

  const mockOrders = loadMockOrders();
  const order = mockOrders.find((row) => row.id === Number(id));
  if (!order) {
    return Promise.reject(new Error("订单不存在"));
  }
  return Promise.resolve(normalizeOrderRow(order));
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
  const originalUnitPrice = Number(cartItem.min_price) || 0;
  const discountRate = 0.1;
  const payUnitPrice = Math.round(originalUnitPrice * (1 - discountRate));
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
    original_unit_price: originalUnitPrice,
    pay_unit_price: payUnitPrice,
    original_subtotal: originalUnitPrice * quantity,
    pay_subtotal: payUnitPrice * quantity,
  };
}

function buildPreviewResult(items, addressId, shippingHours = 1) {
  const freight = 0;
  const totalAmount = items.reduce((sum, row) => sum + row.original_subtotal, 0);
  const paySubtotal = items.reduce((sum, row) => sum + row.pay_subtotal, 0);
  const payAmount = paySubtotal + freight;
  const discount = totalAmount - paySubtotal;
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
  const originalUnitPrice = Number(sku?.price ?? product.min_price) || 0;
  const discountRate = 0.1;
  const payUnitPrice = Math.round(originalUnitPrice * (1 - discountRate));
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
    original_unit_price: originalUnitPrice,
    pay_unit_price: payUnitPrice,
    original_subtotal: originalUnitPrice * quantity,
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
 * 创建订单
 * @param {{ address_id?: number, address_snap?: object, remark?: string, items: Array<{ product_id: number, sku_id?: number, quantity: number, cart_id?: number }> }} payload
 */
export async function createOrder(payload) {
  // return request({
  //   url: "/api/orders",
  //   method: "POST",
  //   data: payload,
  // }).then((res) => unwrap(res));

  await new Promise((resolve) => setTimeout(resolve, 400));

  const items = Array.isArray(payload.items) ? payload.items : [];
  if (items.length === 0) {
    return Promise.reject(new Error("订单商品不能为空"));
  }

  const orderItems = payload.items;
  let preview;
  let sourceCartItems = [];

  try {
    preview = buildOrderPreviewFromPayloadItems(
      orderItems,
      payload.address_id
    );
    sourceCartItems = orderItems.map((row) =>
      findCartItemForOrderRow(loadMockCart(), row)
    );
  } catch {
    if (orderItems.length === 1 && !orderItems[0].cart_id) {
      preview = await fetchOrderPreview({
        product_id: orderItems[0].product_id,
        sku_id: orderItems[0].sku_id,
        quantity: orderItems[0].quantity,
        address_id: payload.address_id,
      });
    } else {
      return Promise.reject(new Error("订单商品必须来自购物车"));
    }
  }

  const mockOrders = loadMockOrders();
  const nextId =
    mockOrders.length > 0
      ? Math.max(...mockOrders.map((row) => row.id)) + 1
      : 1;
  const order = {
    id: nextId,
    order_no: `JX${Date.now()}${String(nextId).padStart(3, "0")}`,
    user_id: 1,
    address_id: payload.address_id ?? preview.address?.id ?? null,
    address_snap: payload.address_snap || preview.address || null,
    total_amount: preview.price.total_amount,
    freight: preview.price.freight,
    pay_amount: preview.price.pay_amount,
    status: OrderStatus.PENDING_PAYMENT,
    pay_time: null,
    remark: payload.remark || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    items: preview.items.map((row, index) => ({
      id: nextId * 10 + index,
      order_id: nextId,
      product_id: row.product_id,
      quantity: row.quantity,
      unit_price: row.pay_unit_price,
      subtotal: row.pay_subtotal,
      product_snap: buildProductSnapFromSources(row, sourceCartItems[index]),
    })),
  };

  mockOrders.unshift(order);
  saveMockOrders(mockOrders);
  return order;
}

/**
 * 发起订单支付
 * @param {number} orderId
 */
export async function payOrder(orderId) {
  // return request({
  //   url: `/api/orders/${orderId}/pay`,
  //   method: "POST",
  // }).then((res) => unwrap(res));

  await new Promise((resolve) => setTimeout(resolve, 800));

  const mockOrders = loadMockOrders();
  const order = mockOrders.find((row) => row.id === Number(orderId));
  if (!order) {
    return Promise.reject(new Error("订单不存在"));
  }
  if (order.status !== OrderStatus.PENDING_PAYMENT) {
    return Promise.reject(new Error("订单状态不可支付"));
  }

  order.status = OrderStatus.PAID;
  order.pay_time = new Date().toISOString();
  order.updated_at = order.pay_time;
  order.wx_pay_no = `WX${Date.now()}`;
  saveMockOrders(mockOrders);

  return {
    order_id: order.id,
    order_no: order.order_no,
    pay_amount: order.pay_amount,
    status: order.status,
  };
}
