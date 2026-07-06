"use strict";
const common_vendor = require("../../common/vendor.js");
const STORAGE_KEY_CART = "mock_cart";
const STORAGE_KEY_ORDERS = "mock_orders";
function readStorage(key) {
  try {
    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : null;
    }
    if (typeof common_vendor.index !== "undefined") {
      const stored = common_vendor.index.getStorageSync(key);
      if (stored == null || stored === "") {
        return null;
      }
      return typeof stored === "string" ? JSON.parse(stored) : stored;
    }
  } catch {
  }
  return null;
}
function writeStorage(key, data) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, JSON.stringify(data));
      return;
    }
    if (typeof common_vendor.index !== "undefined") {
      common_vendor.index.setStorageSync(key, data);
    }
  } catch {
  }
}
function removeStorage(key) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(key);
      return;
    }
    if (typeof common_vendor.index !== "undefined") {
      common_vendor.index.removeStorageSync(key);
    }
  } catch {
  }
}
function getDefaultMockCart() {
  return [];
}
function getDefaultMockOrders() {
  return [];
}
function loadMockCart() {
  const stored = readStorage(STORAGE_KEY_CART);
  return stored ?? getDefaultMockCart();
}
function saveMockCart(cartItems) {
  writeStorage(STORAGE_KEY_CART, cartItems);
}
function loadMockOrders() {
  const stored = readStorage(STORAGE_KEY_ORDERS);
  return stored ?? getDefaultMockOrders();
}
function saveMockOrders(orders) {
  writeStorage(STORAGE_KEY_ORDERS, orders);
}
function resetTradeMockData() {
  removeStorage(STORAGE_KEY_CART);
  removeStorage(STORAGE_KEY_ORDERS);
  console.log("交易链路 Mock 数据（购物车+订单）已清空，请刷新页面");
}
if (typeof window !== "undefined") {
  window.resetTradeMockData = resetTradeMockData;
}
exports.loadMockCart = loadMockCart;
exports.loadMockOrders = loadMockOrders;
exports.saveMockCart = saveMockCart;
exports.saveMockOrders = saveMockOrders;
