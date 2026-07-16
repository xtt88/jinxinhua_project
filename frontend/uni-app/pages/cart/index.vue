<template>
  <view class="cart-page">
    <view class="cart-header" :style="headerStyle">
      <view class="cart-header__body">
        <view class="cart-header__title-wrap">
          <text class="cart-header__title">购物车 ({{ cartItems.length }})</text>
        </view>
        <view class="cart-header__toolbar">
          <view class="cart-header__actions">
            <view
              class="cart-header__search"
              :class="{ 'cart-header__search--active': searchPanelOpen }"
              @tap="onSearchTap"
            >
              <view class="cart-header__search-icon">
                <view class="cart-header__search-lens" />
                <view class="cart-header__search-handle" />
              </view>
            </view>
            <text class="cart-header__manage" @tap="toggleManageMode">
              {{ manageMode ? "完成" : "管理" }}
            </text>
            <text
              v-if="showHeaderDelete"
              class="cart-header__delete"
              :class="{ 'cart-header__delete--disabled': !canDelete }"
              @tap="onHeaderDelete"
            >
              删除
            </text>
          </view>
          <view
            class="cart-header__side cart-header__side--right"
            :style="{ width: headerSideWidth + 'px' }"
          />
        </view>
      </view>
    </view>

    <view
      v-if="searchPanelOpen"
      class="cart-search-panel"
      :style="{ top: headerTotalHeight + 'px' }"
    >
      <view class="cart-search-panel__box">
        <input
          class="cart-search-panel__input"
          type="text"
          v-model="searchKeyword"
          placeholder="搜索购物车商品"
          placeholder-class="cart-search-panel__placeholder"
          confirm-type="search"
          :focus="searchInputFocus"
          @confirm="onSearchConfirm"
        />
        <text class="cart-search-panel__confirm" @tap="onSearchConfirm">确认</text>
      </view>
    </view>

    <view class="cart-content" :style="contentStyle">
      <view v-if="pageLoading && cartItems.length === 0" class="cart-loading">
        <text class="cart-loading__text">加载中...</text>
      </view>

      <view v-else-if="cartItems.length === 0" class="cart-empty">
        <text class="cart-empty__text">购物车暂无商品，快去选购吧</text>
      </view>

      <view v-else-if="searchNoResult" class="cart-empty">
        <text class="cart-empty__text">你的购物车内未添加该商品</text>
      </view>

      <scroll-view
        v-else
        class="cart-scroll"
        scroll-y
        :enhanced="true"
        :show-scrollbar="false"
        @scroll="onScroll"
      >
        <view
          v-if="useVirtualList"
          class="cart-virtual-spacer"
          :style="{ height: topSpacerHeight + 'px' }"
        />

        <view
          v-for="item in displayItems"
          :key="item.id"
          class="cart-item"
          :class="{
            'cart-item--disabled': !isItemSelectable(item),
          }"
        >
          <view
            class="cart-item__checkbox"
            :class="{
              'cart-item__checkbox--checked': isItemSelected(item),
              'cart-item__checkbox--disabled': !isItemSelectable(item),
            }"
            @tap="onItemCheckTap(item)"
          >
            <view
              v-if="isItemSelected(item)"
              class="cart-item__checkbox-dot"
            />
          </view>

          <view class="cart-item__thumb-wrap">
            <image
              class="cart-item__thumb"
              :src="item.cover_img"
              mode="aspectFill"
              lazy-load
            />
            <view
              v-if="getItemStatusLabel(item)"
              class="cart-item__status-badge"
            >
              <text class="cart-item__status-badge-text">
                {{ getItemStatusLabel(item) }}
              </text>
            </view>
          </view>

          <view class="cart-item__info">
            <text
              class="cart-item__title"
              :class="{ 'cart-item__title--disabled': !isItemSelectable(item) }"
            >
              {{ productFullName(item) }}
            </text>

            <view v-if="isItemNormal(item)" class="cart-item__tags">
              <text class="cart-item__tag">先用后付</text>
              <text class="cart-item__tag">极速退款</text>
            </view>

            <view
              v-if="getCartItemStatus(item) === 'out_of_stock'"
              class="cart-item__stock-row"
            >
              <text class="cart-item__stock-tip">所选款式缺货，请重新选择</text>
              <text class="cart-item__reselect" @tap.stop="onReselect(item)">
                重选 >
              </text>
            </view>

            <view
              v-else-if="getCartItemStatus(item) === 'off_shelf'"
              class="cart-item__unavailable"
            >
              <text class="cart-item__unavailable-text">商品已不能购买</text>
            </view>

            <view v-else class="cart-item__bottom-row">
              <view class="cart-item__price-row">
                <text class="cart-item__currency">¥</text>
                <text class="cart-item__price">{{ formatPrice(item.min_price) }}</text>
              </view>
              <view
                class="cart-stepper"
                :class="{ 'cart-stepper--busy': isQtyBusy(item.id) }"
                @tap.stop
              >
                <view
                  class="cart-stepper__btn"
                  :class="{
                    'cart-stepper__btn--disabled': isQtyBusy(item.id),
                  }"
                  @tap.stop="onQtyMinus(item)"
                >
                  <text class="cart-stepper__btn-icon">−</text>
                </view>
                <text class="cart-stepper__value">{{ item.quantity }}</text>
                <view
                  class="cart-stepper__btn"
                  :class="{
                    'cart-stepper__btn--disabled':
                      isQtyBusy(item.id) || isAtStockLimit(item),
                  }"
                  @tap.stop="onQtyPlus(item)"
                >
                  <text class="cart-stepper__btn-icon">+</text>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view
          v-if="useVirtualList"
          class="cart-virtual-spacer"
          :style="{ height: bottomSpacerHeight + 'px' }"
        />
      </scroll-view>
    </view>

    <view v-if="cartItems.length > 0" class="cart-footer">
      <view
        class="cart-footer__checkbox"
        :class="{
          'cart-footer__checkbox--checked': isAllSelected,
          'cart-footer__checkbox--disabled': selectableItems.length === 0,
        }"
        @tap="onSelectAllTap"
      >
        <view v-if="isAllSelected" class="cart-footer__checkbox-dot" />
      </view>
      <text
        class="cart-footer__select-all"
        :class="{ 'cart-footer__select-all--disabled': selectableItems.length === 0 }"
        @tap="onSelectAllTap"
      >
        全选
      </text>

      <template v-if="!manageMode">
        <view class="cart-footer__total">
          <text class="cart-footer__total-label">合计: </text>
          <text class="cart-footer__total-currency">¥</text>
          <text class="cart-footer__total-price">{{ totalPriceText }}</text>
        </view>
        <view
          class="cart-footer__checkout"
          :class="{ 'cart-footer__checkout--disabled': !canCheckout }"
          @tap="onCheckout"
        >
          <text class="cart-footer__checkout-text">结算 ({{ selectedCount }})</text>
        </view>
      </template>

      <template v-else>
        <view class="cart-footer__manage-spacer" />
      </template>
    </view>

    <view
      v-if="actionLoading"
      class="cart-action-mask"
      @tap.stop
      @touchmove.stop.prevent
    >
      <view class="cart-action-mask__box">
        <text class="cart-action-mask__text">处理中...</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import {
  batchDeleteCartItems,
  batchUpdateCartSelection,
  deleteCartItem,
  fetchCartList,
  getCartItemStatus,
  resolveCoverImg,
  saveCheckoutItems,
  updateCartQuantity,
} from "@/api/cart.js";

const NAV_BAR_EXTRA_BOTTOM = 8;
const TOOLBAR_HEIGHT = 32;
const SEARCH_PANEL_HEIGHT = 52;

const VIRTUAL_THRESHOLD = 30;
const ITEM_HEIGHT = 140;
const VIRTUAL_BUFFER = 4;
const SELECTION_DEBOUNCE_MS = 300;
const QTY_SYNC_DEBOUNCE_MS = 350;

function readLayoutMetrics() {
  const info = uni.getSystemInfoSync();
  let navBar = 44;
  let sideWidth = 88;

  // #ifdef MP-WEIXIN
  try {
    const menuButton = uni.getMenuButtonBoundingClientRect();
    navBar = (menuButton.top - (info.statusBarHeight || 0)) * 2 + menuButton.height;
    sideWidth = Math.max(88, (info.windowWidth || 375) - menuButton.left + 8);
  } catch {
    /* use defaults */
  }
  // #endif

  return {
    statusBarHeight: info.statusBarHeight || 0,
    navBarHeight: navBar,
    headerSideWidth: sideWidth,
  };
}

const initialLayout = readLayoutMetrics();

const statusBarHeight = ref(initialLayout.statusBarHeight);
const navBarHeight = ref(initialLayout.navBarHeight);
const headerSideWidth = ref(initialLayout.headerSideWidth);
const scrollTop = ref(0);

const cartItems = ref([]);
const pageLoading = ref(false);
const hasLoadedOnce = ref(false);
const actionLoading = ref(false);
const manageMode = ref(false);
const searchPanelOpen = ref(false);
const searchInputFocus = ref(false);
const searchKeyword = ref("");
const appliedSearchKeyword = ref("");

let selectionDebounceTimer = null;
const pendingSelectionUpdates = new Map();

/** 数量同步：防抖合并频繁点击 */
const qtySyncTimers = new Map();
const qtyPendingTargets = new Map();
/** @type {import('vue').Ref<Record<number, true>>} */
const qtyBusyMap = ref({});

const headerTotalHeight = computed(
  () =>
    statusBarHeight.value + navBarHeight.value + TOOLBAR_HEIGHT + NAV_BAR_EXTRA_BOTTOM
);

const showHeaderDelete = computed(
  () => manageMode.value && selectedCount.value > 0
);

const headerStyle = computed(() => ({
  paddingTop: `${statusBarHeight.value}px`,
  height: `${headerTotalHeight.value}px`,
}));

const contentStyle = computed(() => ({
  paddingTop: `${
    headerTotalHeight.value + (searchPanelOpen.value ? SEARCH_PANEL_HEIGHT : 0)
  }px`,
}));

const visibleCartItems = computed(() => {
  const kw = appliedSearchKeyword.value.trim().toLowerCase();
  if (!kw) {
    return cartItems.value;
  }
  return cartItems.value.filter((item) => {
    const productName = (item.product_name || "").toLowerCase();
    return productName.includes(kw);
  });
});

const searchNoResult = computed(
  () =>
    appliedSearchKeyword.value.trim().length > 0 && visibleCartItems.value.length === 0
);

const useVirtualList = computed(() => visibleCartItems.value.length > VIRTUAL_THRESHOLD);

const virtualStartIndex = computed(() => {
  if (!useVirtualList.value) return 0;
  return Math.max(0, Math.floor(scrollTop.value / ITEM_HEIGHT) - VIRTUAL_BUFFER);
});

const virtualEndIndex = computed(() => {
  if (!useVirtualList.value) return visibleCartItems.value.length;
  const visibleCount = Math.ceil(480 / ITEM_HEIGHT);
  return Math.min(
    visibleCartItems.value.length,
    virtualStartIndex.value + visibleCount + VIRTUAL_BUFFER * 2
  );
});

const displayItems = computed(() => {
  if (!useVirtualList.value) {
    return visibleCartItems.value;
  }
  return visibleCartItems.value.slice(virtualStartIndex.value, virtualEndIndex.value);
});

const topSpacerHeight = computed(() => virtualStartIndex.value * ITEM_HEIGHT);

const bottomSpacerHeight = computed(() => {
  if (!useVirtualList.value) return 0;
  return (visibleCartItems.value.length - virtualEndIndex.value) * ITEM_HEIGHT;
});

const purchasableItems = computed(() =>
  cartItems.value.filter((item) => isItemNormal(item))
);

const selectableItems = computed(() => {
  if (manageMode.value) {
    return cartItems.value;
  }
  return purchasableItems.value;
});

const selectedItems = computed(() =>
  cartItems.value.filter((item) => item.is_selected && isItemNormal(item))
);

const selectedCount = computed(() => {
  if (manageMode.value) {
    return cartItems.value.filter((item) => item.is_selected).length;
  }
  return selectedItems.value.length;
});

const isAllSelected = computed(() => {
  const list = selectableItems.value;
  if (list.length === 0) return false;
  return list.every((item) => item.is_selected);
});

const totalPriceCents = computed(() =>
  selectedItems.value.reduce(
    (sum, item) => sum + (Number(item.min_price) || 0) * (Number(item.quantity) || 1),
    0
  )
);

const totalPriceText = computed(() => formatPrice(totalPriceCents.value));

const canCheckout = computed(() => selectedItems.value.length > 0 && !actionLoading.value);

const canDelete = computed(() => selectedCount.value > 0 && !actionLoading.value);

function initLayout() {
  const metrics = readLayoutMetrics();
  statusBarHeight.value = metrics.statusBarHeight;
  navBarHeight.value = metrics.navBarHeight;
  headerSideWidth.value = metrics.headerSideWidth;
}

async function loadCartList(options = {}) {
  const { silent = false } = options;
  const isFirstLoad = !hasLoadedOnce.value && cartItems.value.length === 0;

  if (!silent && isFirstLoad) {
    pageLoading.value = true;
  }

  try {
    const list = await fetchCartList();
    cartItems.value = (Array.isArray(list) ? list : []).map(normalizeCartItem);
    hasLoadedOnce.value = true;
  } catch (err) {
    if (!silent || cartItems.value.length === 0) {
      uni.showToast({
        title: err.message || "购物车加载失败",
        icon: "none",
      });
    }
    if (!hasLoadedOnce.value) {
      cartItems.value = [];
    }
  } finally {
    pageLoading.value = false;
  }
}

function isItemSelectable(item) {
  if (manageMode.value) {
    return true;
  }
  return isItemNormal(item);
}

function canToggleItem(item) {
  if (actionLoading.value) return false;
  if (manageMode.value) return true;
  return isItemNormal(item);
}

function isItemSelected(item) {
  return Boolean(item.is_selected);
}

function productFullName(item) {
  const brand = item.brand_name || "";
  const name = item.product_name || "";
  if (brand && name) {
    return `${brand} ${name}`;
  }
  return brand || name;
}

function formatPrice(cents) {
  const yuan = (Number(cents) || 0) / 100;
  return yuan.toFixed(2);
}

function getItemStatusLabel(item) {
  const status = getCartItemStatus(item);
  if (status === "off_shelf") return "商品下架";
  if (status === "out_of_stock") return "款式缺货";
  return "";
}

function isItemNormal(item) {
  return getCartItemStatus(item) === "normal";
}

function onSearchTap() {
  searchPanelOpen.value = !searchPanelOpen.value;
  if (searchPanelOpen.value) {
    searchInputFocus.value = false;
    setTimeout(() => {
      searchInputFocus.value = true;
    }, 50);
    return;
  }
  clearCartSearch();
}

function onSearchConfirm() {
  appliedSearchKeyword.value = searchKeyword.value.trim();
  scrollTop.value = 0;
}

function clearCartSearch() {
  searchKeyword.value = "";
  appliedSearchKeyword.value = "";
  searchInputFocus.value = false;
}

function normalizeCartItem(raw) {
  return {
    ...raw,
    cover_img: resolveCoverImg(raw),
    is_selected: Boolean(raw.is_selected) && getCartItemStatus(raw) === "normal",
  };
}

function queueSelectionSync(id, selected) {
  pendingSelectionUpdates.set(id, selected);
  if (selectionDebounceTimer) {
    clearTimeout(selectionDebounceTimer);
  }
  selectionDebounceTimer = setTimeout(syncPendingSelections, SELECTION_DEBOUNCE_MS);
}

async function syncPendingSelections() {
  if (pendingSelectionUpdates.size === 0) return;

  const updates = Array.from(pendingSelectionUpdates.entries()).map(([id, selected]) => ({
    id,
    selected,
  }));
  pendingSelectionUpdates.clear();

  actionLoading.value = true;
  try {
    await batchUpdateCartSelection(updates);
  } catch (err) {
    uni.showToast({
      title: err.message || "更新勾选状态失败",
      icon: "none",
    });
    await loadCartList({ silent: true });
  } finally {
    actionLoading.value = false;
  }
}

function setItemSelected(item, selected) {
  if (!canToggleItem(item) && !(item.is_selected && !selected)) return;

  const index = cartItems.value.findIndex((row) => row.id === item.id);
  if (index < 0) return;

  cartItems.value[index] = {
    ...cartItems.value[index],
    is_selected: selected,
  };

  if (!manageMode.value && !isItemNormal(item)) {
    return;
  }
  queueSelectionSync(item.id, selected);
}

function onItemCheckTap(item) {
  if (!canToggleItem(item)) return;
  setItemSelected(item, !item.is_selected);
}

function onSelectAllTap() {
  if (selectableItems.value.length === 0 || actionLoading.value) return;

  const nextSelected = !isAllSelected.value;
  const targetIds = new Set(selectableItems.value.map((item) => item.id));
  const updates = [];

  cartItems.value = cartItems.value.map((item) => {
    if (!targetIds.has(item.id)) {
      return item;
    }
    updates.push({ id: item.id, selected: nextSelected });
    return {
      ...item,
      is_selected: nextSelected,
    };
  });

  pendingSelectionUpdates.clear();
  if (selectionDebounceTimer) {
    clearTimeout(selectionDebounceTimer);
    selectionDebounceTimer = null;
  }

  actionLoading.value = true;
  batchUpdateCartSelection(updates)
    .catch((err) => {
      uni.showToast({
        title: err.message || "全选操作失败",
        icon: "none",
      });
      return loadCartList();
    })
    .finally(() => {
      actionLoading.value = false;
    });
}

function toggleManageMode() {
  manageMode.value = !manageMode.value;
}

function onHeaderDelete() {
  if (!canDelete.value) return;
  onBatchDelete();
}

function onReselect(item) {
  uni.navigateTo({
    url: `/pages/product/detail?product_id=${item.product_id}`,
    fail: () => {
      uni.showToast({
        title: "商品详情页暂未开放",
        icon: "none",
      });
    },
  });
}

function isQtyBusy(id) {
  return Boolean(qtyBusyMap.value[id]);
}

function setQtyBusy(id, busy) {
  const next = { ...qtyBusyMap.value };
  if (busy) {
    next[id] = true;
  } else {
    delete next[id];
  }
  qtyBusyMap.value = next;
}

function resolveMaxStock(item) {
  const stock = Number(item.sku_stock);
  if (Number.isFinite(stock) && stock > 0) {
    return stock;
  }
  return null;
}

function isAtStockLimit(item) {
  const max = resolveMaxStock(item);
  if (max == null) return false;
  return Number(item.quantity) >= max;
}

function applyOptimisticQuantity(id, quantity) {
  const index = cartItems.value.findIndex((row) => row.id === id);
  if (index < 0) return;
  cartItems.value[index] = {
    ...cartItems.value[index],
    quantity,
  };
}

function scheduleQtySync(id, quantity) {
  qtyPendingTargets.set(id, quantity);
  const existing = qtySyncTimers.get(id);
  if (existing) {
    clearTimeout(existing);
  }
  qtySyncTimers.set(
    id,
    setTimeout(() => {
      flushQtySync(id);
    }, QTY_SYNC_DEBOUNCE_MS)
  );
}

async function flushQtySync(id) {
  qtySyncTimers.delete(id);
  const quantity = qtyPendingTargets.get(id);
  qtyPendingTargets.delete(id);
  if (quantity == null) return;

  setQtyBusy(id, true);
  try {
    await updateCartQuantity(id, quantity);
  } catch (err) {
    uni.showToast({
      title: err.message || "更新数量失败",
      icon: "none",
    });
    await loadCartList({ silent: true });
  } finally {
    setQtyBusy(id, false);
  }
}

function onQtyPlus(item) {
  if (!isItemNormal(item) || isQtyBusy(item.id) || actionLoading.value) return;

  const current = Math.max(1, Number(item.quantity) || 1);
  const max = resolveMaxStock(item);
  if (max != null && current >= max) {
    uni.showToast({ title: "已达库存上限", icon: "none" });
    return;
  }

  const next = max != null ? Math.min(current + 1, max) : current + 1;
  applyOptimisticQuantity(item.id, next);
  scheduleQtySync(item.id, next);
}

function onQtyMinus(item) {
  if (!isItemNormal(item) || isQtyBusy(item.id) || actionLoading.value) return;

  const current = Math.max(1, Number(item.quantity) || 1);
  if (current <= 1) {
    confirmRemoveCartItem(item);
    return;
  }

  const next = current - 1;
  applyOptimisticQuantity(item.id, next);
  scheduleQtySync(item.id, next);
}

function confirmRemoveCartItem(item) {
  uni.showModal({
    title: "提示",
    content: "是否从购物车移除该商品？",
    confirmText: "移除",
    cancelText: "取消",
    success: (res) => {
      if (res.confirm) {
        removeCartItemById(item.id);
      }
    },
  });
}

async function removeCartItemById(id) {
  // 取消该行未发出的数量同步，避免删完后又写回
  const timer = qtySyncTimers.get(id);
  if (timer) {
    clearTimeout(timer);
    qtySyncTimers.delete(id);
  }
  qtyPendingTargets.delete(id);

  const snapshot = cartItems.value.slice();
  cartItems.value = cartItems.value.filter((row) => row.id !== id);

  setQtyBusy(id, true);
  actionLoading.value = true;
  try {
    await deleteCartItem(id);
  } catch (err) {
    cartItems.value = snapshot;
    uni.showToast({
      title: err.message || "移除失败",
      icon: "none",
    });
  } finally {
    setQtyBusy(id, false);
    actionLoading.value = false;
  }
}

function onCheckout() {
  if (!canCheckout.value) return;

  const items = selectedItems.value.map((item) => ({
    id: item.id,
    product_id: item.product_id,
    sku_id: item.sku_id ?? null,
    quantity: item.quantity,
    brand_name: item.brand_name,
    product_name: item.product_name,
    min_price: item.min_price,
    cover_img: item.cover_img || resolveCoverImg(item),
    main_images: item.main_images,
    sku_label: item.sku_label || "",
  }));

  try {
    saveCheckoutItems(items);
  } catch (err) {
    uni.showToast({
      title: err.message || "结算数据保存失败",
      icon: "none",
    });
    return;
  }

  uni.navigateTo({
    url: "/pages/cart/confirm/index?from=cart",
    fail(err) {
      uni.showToast({
        title: err.errMsg || "跳转失败，请重试",
        icon: "none",
      });
    },
  });
}

async function onBatchDelete() {
  if (!canDelete.value) return;

  const ids = cartItems.value
    .filter((item) => item.is_selected)
    .map((item) => item.id);

  if (ids.length === 0) return;

  actionLoading.value = true;
  try {
    await batchDeleteCartItems(ids);
    manageMode.value = false;
    await loadCartList({ silent: true });
    uni.showToast({
      title: "删除成功",
      icon: "success",
    });
  } catch (err) {
    uni.showToast({
      title: err.message || "删除失败",
      icon: "none",
    });
  } finally {
    actionLoading.value = false;
  }
}

function onScroll(event) {
  scrollTop.value = event.detail?.scrollTop || 0;
}

onLoad(() => {
  initLayout();
  loadCartList();
});

onShow(() => {
  if (hasLoadedOnce.value) {
    loadCartList({ silent: true });
  }
});
</script>

<style lang="scss" scoped>
@import "@/styles/design-tokens.scss";

.cart-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: $ds-surface-container-lowest;
  box-sizing: border-box;
}

.cart-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding-left: $ds-container-padding;
  padding-right: $ds-container-padding;
  padding-bottom: 8px;
  background-color: $ds-surface-container-lowest;
  border-bottom: 1px solid $ds-surface-container;
  box-sizing: border-box;
}

.cart-header__body {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 0;
}

.cart-header__title-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
}

.cart-header__toolbar {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  height: 32px;
}

.cart-header__actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
  z-index: 2;
}

.cart-header__side {
  flex-shrink: 0;
}

.cart-header__side--right {
  height: 32px;
}

.cart-header__search {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: $ds-rounded-full;
}

.cart-header__search--active {
  background-color: $ds-surface-container;
}

.cart-search-panel {
  position: fixed;
  left: 0;
  right: 0;
  z-index: 99;
  padding: 8px $ds-container-padding;
  background-color: $ds-surface-container-lowest;
  border-bottom: 1px solid $ds-surface-container;
  box-sizing: border-box;
}

.cart-search-panel__box {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}

.cart-search-panel__input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 12px;
  border-radius: $ds-rounded-full;
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
  box-sizing: border-box;
}

.cart-search-panel__placeholder {
  color: $ds-on-surface-variant;
}

.cart-search-panel__confirm {
  flex-shrink: 0;
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-primary;
}

.cart-header__search-icon {
  position: relative;
  width: 18px;
  height: 18px;
}

.cart-header__search-lens {
  width: 14px;
  height: 14px;
  border: 2px solid $ds-outline;
  border-radius: $ds-rounded-full;
  box-sizing: border-box;
}

.cart-header__search-handle {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 2px;
  height: 7px;
  background-color: $ds-outline;
  border-radius: 1px;
  transform: rotate(-45deg);
  transform-origin: center bottom;
}

.cart-header__title {
  font-size: $ds-font-nav-title-size;
  font-weight: $ds-font-nav-title-weight;
  line-height: $ds-font-nav-title-line-height;
  color: $ds-on-surface;
}

.cart-header__manage {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-outline;
}

.cart-header__delete {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-secondary-container;
}

.cart-header__delete--disabled {
  opacity: 0.4;
}

.cart-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.cart-loading,
.cart-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: $ds-card-inner-padding;
}

.cart-loading__text,
.cart-empty__text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-outline;
}

.cart-scroll {
  flex: 1;
  height: 0;
  width: 100%;
}

.cart-item {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  min-height: $ds-cart-item-height;
  padding: $ds-container-padding;
  gap: $ds-gutter-x;
  background-color: $ds-surface-container-lowest;
  border-bottom: 1px solid $ds-surface-container;
  box-sizing: border-box;
}

.cart-item--disabled {
  opacity: 0.72;
}

.cart-item__checkbox {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin-top: 28px;
  border-radius: $ds-rounded-full;
  border: 1.5px solid $ds-outline-variant;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.cart-item__checkbox--checked {
  border-color: $ds-primary;
  background-color: $ds-primary;
}

.cart-item__checkbox--disabled {
  border-color: $ds-surface-container-high;
  background-color: $ds-surface-container-low;
}

.cart-item__checkbox-dot {
  width: 8px;
  height: 8px;
  border-radius: $ds-rounded-full;
  background-color: $ds-on-primary;
}

.cart-item__thumb-wrap {
  position: relative;
  flex-shrink: 0;
  width: $ds-product-image-size;
  height: $ds-product-image-size;
  border-radius: $ds-rounded-default;
  overflow: hidden;
  background-color: $ds-surface-container-low;
}

.cart-item__thumb {
  width: 100%;
  height: 100%;
}

.cart-item__status-badge {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 2px 4px;
  background-color: rgba($ds-inverse-surface, 0.55);
}

.cart-item__status-badge-text {
  display: block;
  text-align: center;
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-inverse-on-surface;
}

.cart-item__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cart-item__title {
  font-size: $ds-font-product-title-size;
  font-weight: $ds-font-product-title-weight;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.cart-item__title--disabled {
  color: $ds-outline;
}

.cart-item__tags {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 6px;
}

.cart-item__tag {
  padding: 2px 6px;
  border-radius: $ds-rounded-full;
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
  background-color: $ds-surface-container;
}

.cart-item__stock-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cart-item__stock-tip {
  flex: 1;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
}

.cart-item__reselect {
  flex-shrink: 0;
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-tertiary;
}

.cart-item__unavailable {
  margin-top: 2px;
}

.cart-item__unavailable-text {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
}

.cart-item__bottom-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 2px;
}

.cart-item__price-row {
  display: flex;
  flex-direction: row;
  align-items: baseline;
}

.cart-item__currency {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-secondary-container;
}

.cart-item__price {
  font-size: $ds-font-price-lg-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-price-lg-line-height;
  color: $ds-secondary-container;
}

.cart-stepper {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 28px;
  border: 1px solid $ds-outline-variant;
  border-radius: $ds-rounded-default;
  overflow: hidden;
  background-color: $ds-surface-container-lowest;
  box-sizing: border-box;
}

.cart-stepper--busy {
  opacity: 0.55;
}

.cart-stepper__btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: $ds-surface-container-low;
}

.cart-stepper__btn--disabled {
  opacity: 0.4;
  pointer-events: none;
}

.cart-stepper__btn-icon {
  font-size: 16px;
  line-height: 1;
  color: $ds-on-surface;
  font-weight: 500;
}

.cart-stepper__value {
  min-width: 32px;
  padding: 0 4px;
  text-align: center;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface;
  box-sizing: border-box;
}

.cart-footer {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 8px $ds-container-padding;
  background-color: $ds-surface-container-lowest;
  border-top: 1px solid $ds-surface-container;
  box-sizing: border-box;
}

.cart-footer__checkbox {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: $ds-rounded-full;
  border: 1.5px solid $ds-outline-variant;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.cart-footer__checkbox--checked {
  border-color: $ds-primary;
  background-color: $ds-primary;
}

.cart-footer__checkbox--disabled {
  border-color: $ds-surface-container-high;
  background-color: $ds-surface-container-low;
}

.cart-footer__checkbox-dot {
  width: 8px;
  height: 8px;
  border-radius: $ds-rounded-full;
  background-color: $ds-on-primary;
}

.cart-footer__select-all {
  margin-left: 8px;
  margin-right: 12px;
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.cart-footer__select-all--disabled {
  color: $ds-outline;
}

.cart-footer__total {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  align-items: baseline;
  justify-content: flex-end;
  margin-right: 12px;
}

.cart-footer__total-label {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.cart-footer__total-currency,
.cart-footer__total-price {
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-secondary-container;
}

.cart-footer__checkout,
.cart-footer__delete {
  flex-shrink: 0;
  min-width: 96px;
  height: 36px;
  padding: 0 14px;
  border-radius: $ds-rounded-full;
  background-color: $ds-primary;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cart-footer__checkout--disabled,
.cart-footer__delete--disabled {
  background-color: $ds-surface-container-high;
}

.cart-footer__checkout-text,
.cart-footer__delete-text {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-primary;
}

.cart-footer__checkout--disabled .cart-footer__checkout-text,
.cart-footer__delete--disabled .cart-footer__delete-text {
  color: $ds-outline;
}

.cart-footer__manage-spacer {
  flex: 1;
}

.cart-action-mask {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba($ds-inverse-surface, 0.08);
}

.cart-action-mask__box {
  padding: 16px 24px;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container-lowest;
  box-shadow: $ds-shadow-sm;
}

.cart-action-mask__text {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}
</style>
