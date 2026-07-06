"use strict";
const common_vendor = require("../common/vendor.js");
require("../utils/mock/product.js");
require("../utils/mock/trade-storage.js");
const CART_CHECKOUT_STORAGE_KEY = "cart_checkout_items";
function saveCheckoutItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("结算商品不能为空");
  }
  common_vendor.index.setStorageSync(CART_CHECKOUT_STORAGE_KEY, {
    items,
    saved_at: Date.now()
  });
}
function readCheckoutItems() {
  try {
    const raw = common_vendor.index.getStorageSync(CART_CHECKOUT_STORAGE_KEY);
    if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) {
      return null;
    }
    return raw.items;
  } catch {
    return null;
  }
}
function clearCheckoutItems() {
  try {
    common_vendor.index.removeStorageSync(CART_CHECKOUT_STORAGE_KEY);
  } catch {
  }
}
exports.clearCheckoutItems = clearCheckoutItems;
exports.readCheckoutItems = readCheckoutItems;
exports.saveCheckoutItems = saveCheckoutItems;
