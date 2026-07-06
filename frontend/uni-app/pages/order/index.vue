<template>
  <view class="order-page">
    <view class="order-header" :style="headerStyle">
      <view class="order-header__body">
        <view class="order-header__nav-row">
          <view class="order-header__search" @tap="onSearchTap">
            <uni-icons type="search" :size="16" :color="iconMutedColor" />
            <text class="order-header__search-text">搜索订单</text>
          </view>
          <view class="order-header__side" :style="{ width: headerSideWidth + 'px' }" />
        </view>
      </view>
    </view>

    <view class="order-body" :style="bodyStyle">
      <scroll-view
        class="order-tabs"
        scroll-x
        :show-scrollbar="false"
        :scroll-into-view="activeTabScrollId"
      >
        <view class="order-tabs__inner">
          <view
            v-for="tab in statusTabs"
            :id="'order-tab-' + tab.key"
            :key="tab.key"
            class="order-tab"
            :class="{ 'order-tab--active': activeTabKey === tab.key }"
            @tap="onTabChange(tab.key)"
          >
            <text
              class="order-tab__text"
              :class="{ 'order-tab__text--active': activeTabKey === tab.key }"
            >
              {{ tab.label }}
            </text>
          </view>
        </view>
      </scroll-view>

      <view class="order-toolbar">
        <view class="order-toolbar__left">
          <view class="order-toolbar__btn" @tap="onFilterTap">
            <uni-icons type="tune" :size="16" :color="iconMutedColor" />
            <text class="order-toolbar__btn-text">筛选</text>
          </view>
          <view class="order-toolbar__btn" @tap="onManageTap">
            <uni-icons type="gear" :size="16" :color="iconMutedColor" />
            <text class="order-toolbar__btn-text">
              {{ manageMode ? "完成" : "管理" }}
            </text>
          </view>
        </view>
        <text class="order-toolbar__count">共{{ totalCount }}个订单</text>
      </view>

      <view class="order-list-wrap">
        <view v-if="pageLoading && orders.length === 0" class="order-state">
          <text class="order-state__text">加载中...</text>
        </view>

        <view v-else-if="orders.length === 0" class="order-state">
          <text class="order-state__text">暂无订单</text>
        </view>

        <scroll-view
          v-else
          class="order-scroll"
          scroll-y
          :enhanced="true"
          :show-scrollbar="false"
          :lower-threshold="120"
          @scroll="onScroll"
          @scrolltolower="onScrollToLower"
        >
          <view
            v-if="useVirtualList"
            class="order-virtual-spacer"
            :style="{ height: topSpacerHeight + 'px' }"
          />

          <view
            v-for="order in displayOrders"
            :key="order.id"
            class="order-card"
          >
            <view class="order-card__head">
              <view
                v-if="manageMode"
                class="order-card__checkbox"
                :class="{
                  'order-card__checkbox--checked': isOrderSelected(order),
                }"
                @tap="onOrderCheckTap(order)"
              >
                <view
                  v-if="isOrderSelected(order)"
                  class="order-card__checkbox-dot"
                />
              </view>
              <text class="order-card__title">{{ order.product_title }}</text>
              <text
                class="order-card__status"
                :class="statusClass(order.status)"
              >
                {{ getOrderStatusLabel(order.status) }}
              </text>
            </view>

            <view class="order-card__body">
              <image
                class="order-card__thumb"
                :src="order.cover_img || defaultPlaceholder"
                mode="aspectFill"
                lazy-load
              />
              <view class="order-card__info">
                <text class="order-card__sku">{{ order.sku_text }}</text>
                <text class="order-card__qty">数量: {{ order.quantity }}</text>
              </view>
              <view class="order-card__price-col">
                <text class="order-card__currency">¥</text>
                <text class="order-card__price">{{ formatPrice(order.unit_price) }}</text>
              </view>
            </view>

            <view v-if="!manageMode" class="order-card__actions">
              <view
                class="order-card__btn order-card__btn--outline"
                :class="{
                  'order-card__btn--disabled': isAddCartDisabled(order),
                }"
                @tap="onAddToCart(order)"
              >
                <text class="order-card__btn-text order-card__btn-text--outline">
                  加入购物车
                </text>
              </view>
              <view
                class="order-card__btn order-card__btn--primary"
                @tap="onBuyAgain(order)"
              >
                <text class="order-card__btn-text order-card__btn-text--primary">
                  再买一单
                </text>
              </view>
            </view>
          </view>

          <view
            v-if="useVirtualList"
            class="order-virtual-spacer"
            :style="{ height: bottomSpacerHeight + 'px' }"
          />

          <view v-if="loadingMore" class="order-loadmore">
            <text class="order-loadmore__text">加载更多...</text>
          </view>
          <view v-else-if="!hasMore && orders.length > 0" class="order-loadmore">
            <text class="order-loadmore__text">没有更多了</text>
          </view>

          <view class="order-scroll-spacer" />
        </scroll-view>

        <view
          v-if="listLoading && orders.length > 0"
          class="order-list-mask"
          @tap.stop
          @touchmove.stop.prevent
        >
          <text class="order-list-mask__text">加载中...</text>
        </view>
      </view>
    </view>

    <view
      v-if="filterVisible"
      class="order-filter-mask"
      :style="filterMaskStyle"
      @tap="closeFilterPanel"
    >
      <view class="order-filter-panel" @tap.stop>
        <view class="order-filter-panel__header">
          <text class="order-filter-panel__title">订单状态筛选</text>
        </view>
        <view class="order-filter-panel__chips">
          <view
            v-for="option in filterOptions"
            :key="option.value"
            class="order-filter-chip"
            :class="{
              'order-filter-chip--active': isDraftFilterSelected(option.value),
            }"
            @tap="toggleDraftFilter(option.value)"
          >
            <text
              class="order-filter-chip__text"
              :class="{
                'order-filter-chip__text--active': isDraftFilterSelected(option.value),
              }"
            >
              {{ option.label }}
            </text>
          </view>
        </view>
        <view class="order-filter-panel__footer">
          <view class="order-filter-panel__reset" @tap="resetDraftFilters">
            <text class="order-filter-panel__reset-text">重置</text>
          </view>
          <view class="order-filter-panel__confirm" @tap="confirmFilters">
            <text class="order-filter-panel__confirm-text">确认</text>
          </view>
        </view>
      </view>
    </view>

    <view
      v-if="addingCartOrderId"
      class="order-action-mask"
      @tap.stop
      @touchmove.stop.prevent
    />
  </view>
</template>

<script setup>
import { computed, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import UniIcons from "@/uni_modules/uni-icons/components/uni-icons/uni-icons.vue";
import {
  fetchOrderList,
  getOrderStatusLabel,
  ORDER_FILTER_OPTIONS,
  ORDER_STATUS_TABS,
} from "@/api/order.js";
import {
  DS_OUTLINE,
  DS_TABBAR_HEIGHT,
} from "@/styles/design-tokens.js";

const DEFAULT_PLACEHOLDER = "/static/shuijiao.jpg";
const PAGE_SIZE = 20;
const ACTION_DEBOUNCE_MS = 300;
const VIRTUAL_THRESHOLD = 20;
const ORDER_CARD_HEIGHT = 196;
const VIRTUAL_BUFFER = 4;
const TABS_SECTION_HEIGHT = 52;
const TOOLBAR_SECTION_HEIGHT = 40;

const iconMutedColor = DS_OUTLINE;

const statusTabs = ORDER_STATUS_TABS;
const filterOptions = ORDER_FILTER_OPTIONS;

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
    safeAreaBottom: info.safeAreaInsets?.bottom || 0,
  };
}

const initialLayout = readLayoutMetrics();

const statusBarHeight = ref(initialLayout.statusBarHeight);
const navBarHeight = ref(initialLayout.navBarHeight);
const headerSideWidth = ref(initialLayout.headerSideWidth);
const safeAreaBottom = ref(initialLayout.safeAreaBottom);

const orders = ref([]);
const totalCount = ref(0);
const currentPage = ref(1);
const hasMore = ref(true);
const pageLoading = ref(false);
const listLoading = ref(false);
const loadingMore = ref(false);
const hasLoadedOnce = ref(false);

const activeTabKey = ref("all");
const activeTabScrollId = ref("order-tab-all");
const statusFilters = ref([]);
const draftStatusFilters = ref([]);

const manageMode = ref(false);
const selectedOrderIds = ref([]);
const filterVisible = ref(false);
const addingCartOrderId = ref(null);

const scrollTop = ref(0);

let actionDebounceTimer = null;

const headerTotalHeight = computed(
  () => statusBarHeight.value + navBarHeight.value + 8
);

const tabBarReserveHeight = computed(
  () => DS_TABBAR_HEIGHT + safeAreaBottom.value
);

const headerStyle = computed(() => ({
  paddingTop: `${statusBarHeight.value}px`,
  height: `${headerTotalHeight.value}px`,
}));

const bodyStyle = computed(() => ({
  paddingTop: `${headerTotalHeight.value}px`,
}));

const filterPanelTop = computed(
  () =>
    headerTotalHeight.value + TABS_SECTION_HEIGHT + TOOLBAR_SECTION_HEIGHT
);

const filterMaskStyle = computed(() => ({
  top: `${filterPanelTop.value}px`,
}));

const useVirtualList = computed(() => orders.value.length > VIRTUAL_THRESHOLD);

const virtualStartIndex = computed(() => {
  if (!useVirtualList.value) return 0;
  return Math.max(
    0,
    Math.floor(scrollTop.value / ORDER_CARD_HEIGHT) - VIRTUAL_BUFFER
  );
});

const virtualEndIndex = computed(() => {
  if (!useVirtualList.value) return orders.value.length;
  const visibleCount = Math.ceil(520 / ORDER_CARD_HEIGHT);
  return Math.min(
    orders.value.length,
    virtualStartIndex.value + visibleCount + VIRTUAL_BUFFER * 2
  );
});

const displayOrders = computed(() => {
  if (!useVirtualList.value) {
    return orders.value;
  }
  return orders.value.slice(virtualStartIndex.value, virtualEndIndex.value);
});

const topSpacerHeight = computed(
  () => virtualStartIndex.value * ORDER_CARD_HEIGHT
);

const bottomSpacerHeight = computed(() => {
  if (!useVirtualList.value) return 0;
  return (orders.value.length - virtualEndIndex.value) * ORDER_CARD_HEIGHT;
});

const defaultPlaceholder = DEFAULT_PLACEHOLDER;

function initLayout() {
  const metrics = readLayoutMetrics();
  statusBarHeight.value = metrics.statusBarHeight;
  navBarHeight.value = metrics.navBarHeight;
  headerSideWidth.value = metrics.headerSideWidth;
  safeAreaBottom.value = metrics.safeAreaBottom;
}

function formatPrice(cents) {
  const yuan = (Number(cents) || 0) / 100;
  return yuan.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function statusClass(status) {
  const value = Number(status);
  if (value === 3) return "order-card__status--success";
  if (value === 2 || value === 1) return "order-card__status--primary";
  if (value === 4) return "order-card__status--muted";
  if (value === 5 || value === 6) return "order-card__status--muted";
  if (value === 0) return "order-card__status--warning";
  return "";
}

function runDebounced(fn) {
  if (actionDebounceTimer) return;
  actionDebounceTimer = setTimeout(() => {
    actionDebounceTimer = null;
  }, ACTION_DEBOUNCE_MS);
  fn();
}

async function loadOrders(options = {}) {
  const { reset = false, silent = false } = options;

  if (reset) {
    currentPage.value = 1;
    hasMore.value = true;
    if (!silent) {
      if (!hasLoadedOnce.value && orders.value.length === 0) {
        pageLoading.value = true;
      } else {
        listLoading.value = true;
      }
    }
  } else {
    if (!hasMore.value || loadingMore.value) return;
    loadingMore.value = true;
  }

  try {
    const data = await fetchOrderList({
      page: currentPage.value,
      pageSize: PAGE_SIZE,
      tabKey: activeTabKey.value,
      statusFilters: statusFilters.value,
    });

    const list = Array.isArray(data.list) ? data.list : [];
    totalCount.value = Number(data.total) || 0;

    if (reset) {
      orders.value = list;
      scrollTop.value = 0;
    } else {
      orders.value = [...orders.value, ...list];
    }

    hasMore.value = orders.value.length < totalCount.value;
    hasLoadedOnce.value = true;
  } catch (err) {
    uni.showToast({
      title: err.message || "订单加载失败",
      icon: "none",
    });
    if (reset && !hasLoadedOnce.value) {
      orders.value = [];
      totalCount.value = 0;
    }
  } finally {
    pageLoading.value = false;
    listLoading.value = false;
    loadingMore.value = false;
  }
}

function onSearchTap() {
  runDebounced(() => {
    uni.navigateTo({
      url: "/pages/order/search/index",
      fail: () => {
        uni.showToast({ title: "搜索页暂未开放", icon: "none" });
      },
    });
  });
}

function onTabChange(key) {
  if (activeTabKey.value === key || listLoading.value) return;
  runDebounced(() => {
    activeTabKey.value = key;
    activeTabScrollId.value = `order-tab-${key}`;
    loadOrders({ reset: true });
  });
}

function onFilterTap() {
  runDebounced(() => {
    draftStatusFilters.value = [...statusFilters.value];
    filterVisible.value = true;
  });
}

function closeFilterPanel() {
  filterVisible.value = false;
}

function isDraftFilterSelected(value) {
  return draftStatusFilters.value.includes(Number(value));
}

function toggleDraftFilter(value) {
  const num = Number(value);
  const index = draftStatusFilters.value.indexOf(num);
  if (index >= 0) {
    draftStatusFilters.value = draftStatusFilters.value.filter((row) => row !== num);
  } else {
    draftStatusFilters.value = [...draftStatusFilters.value, num];
  }
}

function resetDraftFilters() {
  draftStatusFilters.value = [];
}

function confirmFilters() {
  runDebounced(() => {
    statusFilters.value = [...draftStatusFilters.value];
    filterVisible.value = false;
    loadOrders({ reset: true });
  });
}

function onManageTap() {
  runDebounced(() => {
    manageMode.value = !manageMode.value;
    if (!manageMode.value) {
      selectedOrderIds.value = [];
    }
  });
}

function isOrderSelected(order) {
  return selectedOrderIds.value.includes(order.id);
}

function onOrderCheckTap(order) {
  const ids = selectedOrderIds.value;
  const index = ids.indexOf(order.id);
  if (index >= 0) {
    selectedOrderIds.value = ids.filter((id) => id !== order.id);
  } else {
    selectedOrderIds.value = [...ids, order.id];
  }
}

function isAddCartDisabled(order) {
  return addingCartOrderId.value === order.id || !order.product_id;
}

function onAddToCart(order) {
  if (isAddCartDisabled(order)) return;
  runDebounced(() => {
    addingCartOrderId.value = order.id;
    uni.navigateTo({
      url: `/pages/product/detail/index?product_id=${order.product_id}&open_sku=cart`,
      complete: () => {
        addingCartOrderId.value = null;
      },
      fail: () => {
        addingCartOrderId.value = null;
        uni.showToast({ title: "商品详情页暂未开放", icon: "none" });
      },
    });
  });
}

function onBuyAgain(order) {
  if (!order.product_id) {
    uni.showToast({ title: "商品信息缺失", icon: "none" });
    return;
  }
  runDebounced(() => {
    uni.navigateTo({
      url: `/pages/product/detail/index?product_id=${order.product_id}`,
      fail: () => {
        uni.showToast({ title: "商品详情页暂未开放", icon: "none" });
      },
    });
  });
}

function onScroll(event) {
  scrollTop.value = event.detail?.scrollTop || 0;
}

function onScrollToLower() {
  if (!hasMore.value || loadingMore.value || listLoading.value || pageLoading.value) {
    return;
  }
  currentPage.value += 1;
  loadOrders({ reset: false });
}

onLoad(() => {
  initLayout();
  loadOrders({ reset: true });
});

onShow(() => {
  if (hasLoadedOnce.value) {
    loadOrders({ reset: true, silent: true });
  }
});
</script>

<style lang="scss" scoped>
@import "@/styles/design-tokens.scss";

.order-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: $ds-surface-container-lowest;
}

.order-header {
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

.order-header__body {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.order-header__nav-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: $ds-gutter-x;
  min-height: 36px;
}

.order-header__search {
  flex: 1;
  min-width: 0;
  height: 36px;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-radius: $ds-rounded-full;
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
  box-sizing: border-box;
}

.order-header__search-text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface-variant;
}

.order-header__side {
  flex-shrink: 0;
  height: 36px;
}

.order-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.order-tabs {
  flex-shrink: 0;
  width: 100%;
  white-space: nowrap;
  border-bottom: 1px solid $ds-surface-container;
}

.order-tabs__inner {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 10px $ds-container-padding;
}

.order-tab {
  flex-shrink: 0;
  padding: 6px 14px;
  border-radius: $ds-rounded-full;
  background-color: $ds-surface-container;
}

.order-tab--active {
  background-color: $ds-surface-container-high;
}

.order-tab__text {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-inactive-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.order-tab__text--active {
  font-weight: $ds-font-category-active-weight;
}

.order-toolbar {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 10px $ds-container-padding;
  background-color: $ds-surface-container-lowest;
}

.order-toolbar__left {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
}

.order-toolbar__btn {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 4px;
}

.order-toolbar__btn-text {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface-variant;
}

.order-toolbar__count {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
}

.order-list-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.order-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: $ds-card-inner-padding;
}

.order-state__text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-outline;
}

.order-scroll {
  flex: 1;
  height: 0;
  width: 100%;
  background-color: $ds-surface-container-low;
}

.order-card {
  margin: 0 $ds-container-padding $ds-gutter-y;
  padding: $ds-card-inner-padding;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container-lowest;
  border: 1px solid $ds-surface-container;
  box-sizing: border-box;
}

.order-card__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.order-card__checkbox {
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

.order-card__checkbox--checked {
  border-color: $ds-primary;
  background-color: $ds-primary;
}

.order-card__checkbox-dot {
  width: 8px;
  height: 8px;
  border-radius: $ds-rounded-full;
  background-color: $ds-on-primary;
}

.order-card__title {
  flex: 1;
  min-width: 0;
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-card__status {
  flex-shrink: 0;
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
}

.order-card__status--success {
  color: $ds-tertiary;
}

.order-card__status--primary {
  color: $ds-primary;
}

.order-card__status--warning {
  color: $ds-tertiary-container;
}

.order-card__status--muted {
  color: $ds-outline;
}

.order-card__body {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: $ds-gutter-x;
}

.order-card__thumb {
  flex-shrink: 0;
  width: $ds-product-image-size;
  height: $ds-product-image-size;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container-low;
}

.order-card__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.order-card__sku,
.order-card__qty {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.order-card__price-col {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: baseline;
}

.order-card__currency {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-secondary-container;
}

.order-card__price {
  font-size: $ds-font-price-lg-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-price-lg-line-height;
  color: $ds-secondary-container;
}

.order-card__actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 14px;
}

.order-card__btn {
  min-width: 96px;
  height: 32px;
  padding: 0 12px;
  border-radius: $ds-rounded-full;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.order-card__btn--outline {
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
}

.order-card__btn--primary {
  background-color: $ds-primary;
}

.order-card__btn--disabled {
  opacity: 0.45;
}

.order-card__btn-text {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-label-sm-line-height;
}

.order-card__btn-text--outline {
  color: $ds-on-surface;
}

.order-card__btn-text--primary {
  color: $ds-on-primary;
}

.order-scroll-spacer {
  height: calc(#{$ds-tabbar-height} + env(safe-area-inset-bottom, 0px) + 12px);
}

.order-loadmore {
  padding: 12px 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.order-loadmore__text {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
}

.order-list-mask {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba($ds-inverse-surface, 0.06);
}

.order-list-mask__text {
  padding: 12px 20px;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container-lowest;
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
  box-shadow: $ds-shadow-sm;
}

.order-filter-mask {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 200;
  background-color: rgba($ds-inverse-surface, 0.35);
}

.order-filter-panel {
  width: 100%;
  padding: 20px $ds-card-inner-padding $ds-card-inner-padding;
  border-radius: 0 0 $ds-rounded-lg $ds-rounded-lg;
  background-color: $ds-surface-container-lowest;
  box-shadow: $ds-shadow-sm;
  box-sizing: border-box;
}

.order-filter-panel__header {
  padding-top: 4px;
  padding-bottom: 16px;
}

.order-filter-panel__title {
  display: block;
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.order-filter-panel__chips {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px;
}

.order-filter-chip {
  padding: 6px 12px;
  border-radius: $ds-rounded-full;
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
}

.order-filter-chip--active {
  border-color: $ds-primary;
  background-color: $ds-primary;
}

.order-filter-chip__text {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.order-filter-chip__text--active {
  color: $ds-on-primary;
}

.order-filter-panel__footer {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin-top: 20px;
}

.order-filter-panel__reset,
.order-filter-panel__confirm {
  flex: 1;
  height: 40px;
  border-radius: $ds-rounded-full;
  display: flex;
  align-items: center;
  justify-content: center;
}

.order-filter-panel__reset {
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
}

.order-filter-panel__confirm {
  background-color: $ds-primary;
}

.order-filter-panel__reset-text {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.order-filter-panel__confirm-text {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-primary;
}

.order-action-mask {
  position: fixed;
  inset: 0;
  z-index: 150;
  background-color: transparent;
}
</style>
