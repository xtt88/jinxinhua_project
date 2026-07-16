/** 购物车结算暂存键（跳转确认页时使用） */
export const CART_CHECKOUT_STORAGE_KEY = "cart_checkout_items";

/**
 * 保存待结算购物车项
 * @param {Array<object>} items
 */
export function saveCheckoutItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("结算商品不能为空");
  }
  uni.setStorageSync(CART_CHECKOUT_STORAGE_KEY, {
    items,
    saved_at: Date.now(),
  });
}

/**
 * 读取待结算购物车项
 * @returns {Array<object>|null}
 */
export function readCheckoutItems() {
  try {
    const raw = uni.getStorageSync(CART_CHECKOUT_STORAGE_KEY);
    if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) {
      return null;
    }
    return raw.items;
  } catch {
    return null;
  }
}

/**
 * 清除待结算购物车项
 */
export function clearCheckoutItems() {
  try {
    uni.removeStorageSync(CART_CHECKOUT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export {
  fetchCartList,
  addCartItem,
  updateCartSelection,
  batchUpdateCartSelection,
  updateCartQuantity,
  deleteCartItem,
  batchDeleteCartItems,
  resolveCoverImg,
  getCartItemStatus,
} from "@/utils/services/cart.js";
