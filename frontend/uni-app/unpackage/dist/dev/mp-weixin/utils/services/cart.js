"use strict";
require("../../common/vendor.js");
const utils_services_product = require("./product.js");
const utils_mock_tradeStorage = require("../mock/trade-storage.js");
function resolveCoverImg(item) {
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
function getCartItemStatus(item) {
  if (Number(item.product_status) === 0) {
    return "off_shelf";
  }
  if (Number(item.sku_stock) === 0 || item.stock_status === "out_of_stock" || Number(item.stock_status) === 0) {
    return "out_of_stock";
  }
  return "normal";
}
function buildSkuLabelFromAttributes(attributes) {
  if (!attributes || typeof attributes !== "object") {
    return "";
  }
  return Object.entries(attributes).map(([key, value]) => `${key}: ${value}`).join(" | ");
}
function resolveSkuFromProduct(product, skuId) {
  const skus = Array.isArray(product.skus) ? product.skus : [];
  if (skuId) {
    return skus.find((row) => row.id === skuId) || null;
  }
  return skus[0] || null;
}
function resolveProductImages(product, sku) {
  if (Array.isArray(sku == null ? void 0 : sku.images) && sku.images.length > 0) {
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
function buildCartItemFromProduct(product, sku, quantity, cartItemId) {
  const unitPrice = Number((sku == null ? void 0 : sku.price) ?? product.min_price) || 0;
  const skuStock = sku ? Number(sku.stock) : null;
  const images = resolveProductImages(product, sku);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return {
    id: cartItemId,
    user_id: 1,
    product_id: product.id,
    sku_id: (sku == null ? void 0 : sku.id) ?? null,
    quantity: Math.max(1, Number(quantity) || 1),
    brand_name: product.brand_name || "",
    product_name: product.product_name || "",
    min_price: unitPrice,
    main_images: images,
    cover_img: images[0] || "",
    product_status: product.status ?? 1,
    sku_stock: skuStock ?? 1,
    stock_status: skuStock != null && skuStock <= 0 ? "out_of_stock" : void 0,
    sku_label: buildSkuLabelFromAttributes(sku == null ? void 0 : sku.attributes),
    sku_attributes: (sku == null ? void 0 : sku.attributes) && typeof sku.attributes === "object" ? { ...sku.attributes } : {},
    is_selected: true,
    created_at: now,
    updated_at: now
  };
}
function findCartItemIndexBySkuId(cartItems, skuId) {
  if (skuId == null) {
    return -1;
  }
  return cartItems.findIndex(
    (item) => Number(item.sku_id) === Number(skuId)
  );
}
function fetchCartList() {
  const list = utils_mock_tradeStorage.loadMockCart().map((item) => ({
    ...item,
    cover_img: resolveCoverImg(item),
    is_selected: Boolean(item.is_selected)
  }));
  return Promise.resolve(list);
}
function batchUpdateCartSelection(items) {
  const cartItems = utils_mock_tradeStorage.loadMockCart();
  items.forEach(({ id, selected }) => {
    const item = cartItems.find((row) => row.id === id);
    if (item) {
      item.is_selected = selected;
      item.updated_at = (/* @__PURE__ */ new Date()).toISOString();
    }
  });
  utils_mock_tradeStorage.saveMockCart(cartItems);
  return Promise.resolve(null);
}
function updateCartQuantity(id, quantity) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    return Promise.reject(new Error("数量必须为正整数"));
  }
  const cartItems = utils_mock_tradeStorage.loadMockCart();
  const item = cartItems.find((row) => row.id === id);
  if (!item) {
    return Promise.reject(new Error("购物车项不存在"));
  }
  item.quantity = qty;
  item.updated_at = (/* @__PURE__ */ new Date()).toISOString();
  utils_mock_tradeStorage.saveMockCart(cartItems);
  return Promise.resolve({
    id: item.id,
    product_id: item.product_id,
    quantity: item.quantity
  });
}
function deleteCartItem(id) {
  const cartItems = utils_mock_tradeStorage.loadMockCart();
  const index = cartItems.findIndex((item) => item.id === id);
  if (index >= 0) {
    cartItems.splice(index, 1);
    utils_mock_tradeStorage.saveMockCart(cartItems);
  }
  return Promise.resolve(null);
}
async function batchDeleteCartItems(ids) {
  const cartItems = utils_mock_tradeStorage.loadMockCart();
  const idSet = new Set((Array.isArray(ids) ? ids : []).map(Number));
  const nextItems = cartItems.filter((item) => !idSet.has(item.id));
  utils_mock_tradeStorage.saveMockCart(nextItems);
}
async function addCartItem(payload) {
  const productId = Number(payload.product_id);
  const quantity = Number(payload.quantity) || 1;
  const skuId = payload.sku_id != null ? Number(payload.sku_id) : null;
  if (!productId) {
    return Promise.reject(new Error("无效的商品 ID"));
  }
  const product = await utils_services_product.fetchProductDetail(productId);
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
  const cartItems = utils_mock_tradeStorage.loadMockCart();
  const existingIndex = findCartItemIndexBySkuId(cartItems, (sku == null ? void 0 : sku.id) ?? skuId);
  if (existingIndex >= 0) {
    const existing = cartItems[existingIndex];
    existing.quantity += quantity;
    existing.updated_at = (/* @__PURE__ */ new Date()).toISOString();
    utils_mock_tradeStorage.saveMockCart(cartItems);
    return {
      id: existing.id,
      user_id: existing.user_id,
      product_id: existing.product_id,
      sku_id: existing.sku_id ?? null,
      quantity: existing.quantity
    };
  }
  const newId = cartItems.length > 0 ? Math.max(...cartItems.map((item) => item.id)) + 1 : 1;
  const newItem = buildCartItemFromProduct(product, sku, quantity, newId);
  cartItems.push(newItem);
  utils_mock_tradeStorage.saveMockCart(cartItems);
  return {
    id: newId,
    user_id: 1,
    product_id: productId,
    sku_id: newItem.sku_id,
    quantity: newItem.quantity
  };
}
exports.addCartItem = addCartItem;
exports.batchDeleteCartItems = batchDeleteCartItems;
exports.batchUpdateCartSelection = batchUpdateCartSelection;
exports.deleteCartItem = deleteCartItem;
exports.fetchCartList = fetchCartList;
exports.getCartItemStatus = getCartItemStatus;
exports.resolveCoverImg = resolveCoverImg;
exports.updateCartQuantity = updateCartQuantity;
