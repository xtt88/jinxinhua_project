/** 交易链路 Mock 持久化 storage 键 */
export const STORAGE_KEY_CART = "mock_cart";
export const STORAGE_KEY_ORDERS = "mock_orders";

function readStorage(key) {
  try {
    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : null;
    }
    if (typeof uni !== "undefined") {
      const stored = uni.getStorageSync(key);
      if (stored == null || stored === "") {
        return null;
      }
      return typeof stored === "string" ? JSON.parse(stored) : stored;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function writeStorage(key, data) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, JSON.stringify(data));
      return;
    }
    if (typeof uni !== "undefined") {
      uni.setStorageSync(key, data);
    }
  } catch {
    /* ignore */
  }
}

function removeStorage(key) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(key);
      return;
    }
    if (typeof uni !== "undefined") {
      uni.removeStorageSync(key);
    }
  } catch {
    /* ignore */
  }
}

/** 默认购物车 Mock 数据（localStorage 无数据时使用） */
export function getDefaultMockCart() {
  return [];
}

/** 默认订单 Mock 数据（localStorage 无数据时使用） */
export function getDefaultMockOrders() {
  return [];
}

export function loadMockCart() {
  const stored = readStorage(STORAGE_KEY_CART);
  return stored ?? getDefaultMockCart();
}

export function saveMockCart(cartItems) {
  writeStorage(STORAGE_KEY_CART, cartItems);
}

export function loadMockOrders() {
  const stored = readStorage(STORAGE_KEY_ORDERS);
  return stored ?? getDefaultMockOrders();
}

export function saveMockOrders(orders) {
  writeStorage(STORAGE_KEY_ORDERS, orders);
}

/** 清空交易链路 Mock 数据（购物车 + 订单） */
export function resetTradeMockData() {
  removeStorage(STORAGE_KEY_CART);
  removeStorage(STORAGE_KEY_ORDERS);
  console.log("交易链路 Mock 数据（购物车+订单）已清空，请刷新页面");
}

// H5 开发时在 Console 调用 resetTradeMockData()；小程序无 window，此分支不会执行
if (typeof window !== "undefined") {
  window.resetTradeMockData = resetTradeMockData;
}
