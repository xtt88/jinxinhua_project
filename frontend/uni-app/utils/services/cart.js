import request from "@/utils/request.js";
import { fetchProductDetail } from "@/utils/services/product.js";
import { loadMockCart, saveMockCart } from "@/utils/mock/trade-storage.js";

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

/** 解析主图为封面 URL */
export function resolveCoverImg(item) {
  if (item.cover_img) {
    return item.cover_img;
  }
  const images = item.main_images;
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
 * 商品条目可购状态
 * @returns {'normal' | 'off_shelf' | 'out_of_stock'}
 */
export function getCartItemStatus(item) {
  if (Number(item.product_status) === 0) {
    return "off_shelf";
  }
  if (
    Number(item.sku_stock) === 0 ||
    item.stock_status === "out_of_stock" ||
    Number(item.stock_status) === 0
  ) {
    return "out_of_stock";
  }
  return "normal";
}

function buildSkuLabelFromAttributes(attributes) {
  if (!attributes || typeof attributes !== "object") {
    return "";
  }
  return Object.entries(attributes)
    .map(([key, value]) => `${key}: ${value}`)
    .join(" | ");
}

function resolveSkuFromProduct(product, skuId) {
  const skus = Array.isArray(product.skus) ? product.skus : [];
  if (skuId) {
    return skus.find((row) => row.id === skuId) || null;
  }
  return skus[0] || null;
}

function resolveProductImages(product, sku) {
  if (Array.isArray(sku?.images) && sku.images.length > 0) {
    return sku.images;
  }
  if (Array.isArray(product.cover_images) && product.cover_images.length > 0) {
    return product.cover_images;
  }
  if (Array.isArray(product.main_images) && product.main_images.length > 0) {
    return product.main_images;
  }
  return [];
}

/**
 * 由商品详情 Mock 构建购物车条目（数据唯一来源：商品列表/详情）
 */
function buildCartItemFromProduct(product, sku, quantity, cartItemId) {
  const unitPrice = Number(sku?.price ?? product.min_price) || 0;
  const skuStock = sku ? Number(sku.stock) : null;
  const images = resolveProductImages(product, sku);
  const now = new Date().toISOString();

  return {
    id: cartItemId,
    user_id: 1,
    product_id: product.id,
    sku_id: sku?.id ?? null,
    quantity: Math.max(1, Number(quantity) || 1),
    brand_name: product.brand_name || "",
    product_name: product.product_name || "",
    min_price: unitPrice,
    main_images: images,
    cover_img: images[0] || "",
    product_status: product.status ?? 1,
    sku_stock: skuStock ?? 1,
    stock_status: skuStock != null && skuStock <= 0 ? "out_of_stock" : undefined,
    sku_label: buildSkuLabelFromAttributes(sku?.attributes),
    sku_attributes:
      sku?.attributes && typeof sku.attributes === "object"
        ? { ...sku.attributes }
        : {},
    is_selected: true,
    created_at: now,
    updated_at: now,
  };
}

/**
 * 按 SKU 唯一 id 查找购物车行（sku_id 为关联核心，全局唯一）
 * @param {Array<object>} cartItems
 * @param {number|null} skuId
 */
function findCartItemIndexBySkuId(cartItems, skuId) {
  if (skuId == null) {
    return -1;
  }
  return cartItems.findIndex(
    (item) => Number(item.sku_id) === Number(skuId)
  );
}

/**
 * 获取购物车列表
 * @returns {Promise<Array>}
 */
export function fetchCartList() {
  // TODO: 接口就绪后取消注释
  // return request({
  //   url: "/api/cart",
  //   method: "GET",
  // }).then(unwrap);

  const list = loadMockCart().map((item) => ({
    ...item,
    cover_img: resolveCoverImg(item),
    is_selected: Boolean(item.is_selected),
  }));
  return Promise.resolve(list);
}

/**
 * 更新购物车项勾选状态（防抖后调用）
 * @param {number} id
 * @param {boolean} selected
 */
export function updateCartSelection(id, selected) {
  // TODO: 接口就绪后取消注释
  // return request({
  //   url: `/api/cart/${id}`,
  //   method: "PUT",
  //   data: { is_selected: selected },
  // }).then(unwrap);

  const cartItems = loadMockCart();
  const item = cartItems.find((row) => row.id === id);
  if (item) {
    item.is_selected = selected;
    item.updated_at = new Date().toISOString();
    saveMockCart(cartItems);
  }
  return Promise.resolve({ id, is_selected: selected });
}

/**
 * 批量更新勾选状态
 * @param {Array<{ id: number, selected: boolean }>} items
 */
export function batchUpdateCartSelection(items) {
  // TODO: 接口就绪后取消注释
  // return request({
  //   url: "/api/cart/selection",
  //   method: "PUT",
  //   data: { items },
  // }).then(unwrap);

  const cartItems = loadMockCart();
  items.forEach(({ id, selected }) => {
    const item = cartItems.find((row) => row.id === id);
    if (item) {
      item.is_selected = selected;
      item.updated_at = new Date().toISOString();
    }
  });
  saveMockCart(cartItems);
  return Promise.resolve(null);
}

/**
 * 更新购物车项数量
 * @param {number} id
 * @param {number} quantity 正整数（≥1）
 */
export function updateCartQuantity(id, quantity) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    return Promise.reject(new Error("数量必须为正整数"));
  }

  // TODO: 接口就绪后取消注释
  // return request({
  //   url: `/api/cart/${id}`,
  //   method: "PUT",
  //   data: { quantity: qty },
  // }).then(unwrap);

  const cartItems = loadMockCart();
  const item = cartItems.find((row) => row.id === id);
  if (!item) {
    return Promise.reject(new Error("购物车项不存在"));
  }
  item.quantity = qty;
  item.updated_at = new Date().toISOString();
  saveMockCart(cartItems);
  return Promise.resolve({
    id: item.id,
    product_id: item.product_id,
    quantity: item.quantity,
  });
}

/**
 * 删除购物车项
 * @param {number} id
 */
export function deleteCartItem(id) {
  // TODO: 接口就绪后取消注释
  // return request({
  //   url: `/api/cart/${id}`,
  //   method: "DELETE",
  // }).then(unwrap);

  const cartItems = loadMockCart();
  const index = cartItems.findIndex((item) => item.id === id);
  if (index >= 0) {
    cartItems.splice(index, 1);
    saveMockCart(cartItems);
  }
  return Promise.resolve(null);
}

/**
 * 批量删除购物车项
 * @param {number[]} ids
 */
export async function batchDeleteCartItems(ids) {
  const cartItems = loadMockCart();
  const idSet = new Set((Array.isArray(ids) ? ids : []).map(Number));
  const nextItems = cartItems.filter((item) => !idSet.has(item.id));
  saveMockCart(nextItems);
}

/**
 * 加入购物车（Mock：数据来自商品详情，禁止内部伪造商品）
 * @param {{
 *   product_id: number,
 *   sku_id?: number,
 *   quantity?: number,
 *   brand_name?: string,
 *   product_name?: string,
 *   min_price?: number,
 *   main_images?: string[],
 *   cover_img?: string,
 *   product_status?: number,
 *   sku_stock?: number,
 *   sku_label?: string,
 * }} payload
 */
export async function addCartItem(payload) {
  const productId = Number(payload.product_id);
  const quantity = Number(payload.quantity) || 1;
  const skuId = payload.sku_id != null ? Number(payload.sku_id) : null;

  if (!productId) {
    return Promise.reject(new Error("无效的商品 ID"));
  }

  // TODO: 接口就绪后取消注释
  // return request({
  //   url: "/api/cart",
  //   method: "POST",
  //   data: { product_id: productId, sku_id: skuId, quantity },
  // }).then(unwrap);

  const product = await fetchProductDetail(productId);
  const skus = Array.isArray(product.skus) ? product.skus : [];
  const sku = resolveSkuFromProduct(product, skuId);

  if (skus.length > 0 && skuId == null) {
    return Promise.reject(new Error("请选择商品规格"));
  }
  if (skuId && !sku) {
    return Promise.reject(new Error("所选规格不存在"));
  }
  if (sku && Number(sku.stock) <= 0) {
    return Promise.reject(new Error("所选规格缺货"));
  }

  const cartItems = loadMockCart();
  // 精准匹配：同一 sku_id 累加数量，不同 sku_id 新增一行
  const existingIndex = findCartItemIndexBySkuId(cartItems, sku?.id ?? skuId);

  if (existingIndex >= 0) {
    const existing = cartItems[existingIndex];
    existing.quantity += quantity;
    existing.updated_at = new Date().toISOString();
    saveMockCart(cartItems);
    return {
      id: existing.id,
      user_id: existing.user_id,
      product_id: existing.product_id,
      sku_id: existing.sku_id ?? null,
      quantity: existing.quantity,
    };
  }

  const newId =
    cartItems.length > 0
      ? Math.max(...cartItems.map((item) => item.id)) + 1
      : 1;
  const newItem = buildCartItemFromProduct(product, sku, quantity, newId);
  cartItems.push(newItem);
  saveMockCart(cartItems);

  return {
    id: newId,
    user_id: 1,
    product_id: productId,
    sku_id: newItem.sku_id,
    quantity: newItem.quantity,
  };
}
