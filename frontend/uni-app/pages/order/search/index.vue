<template>
  <view class="order-search-page">
    <view class="order-search-header" :style="headerStyle">
      <view class="order-search-header__row">
        <view class="order-search-header__back" @tap="onBack">
          <uni-icons type="back" :size="20" :color="iconPrimaryColor" />
        </view>
        <view class="order-search-header__input-wrap">
          <uni-icons type="search" :size="16" :color="iconMutedColor" />
          <input
            class="order-search-header__input"
            type="text"
            v-model="keyword"
            placeholder="搜索订单"
            placeholder-class="order-search-header__placeholder"
            confirm-type="search"
            :focus="inputFocus"
            @confirm="onSearchConfirm"
          />
          <view v-if="keyword" class="order-search-header__clear" @tap="clearKeyword">
            <uni-icons type="clear" :size="16" :color="iconMutedColor" />
          </view>
        </view>
        <text class="order-search-header__confirm" @tap="onSearchConfirm">搜索</text>
      </view>
    </view>

    <view class="order-search-body" :style="bodyStyle">
      <view v-if="pageLoading && orders.length === 0" class="order-search-state">
        <text class="order-search-state__text">加载中...</text>
      </view>

      <view v-else-if="hasSearched && orders.length === 0" class="order-search-state">
        <text class="order-search-state__text">未找到相关订单</text>
      </view>

      <view v-else-if="!hasSearched" class="order-search-state">
        <text class="order-search-state__text">输入关键词搜索订单</text>
      </view>

      <scroll-view
        v-else
        class="order-search-scroll"
        scroll-y
        :enhanced="true"
        :show-scrollbar="false"
        :lower-threshold="120"
        @scrolltolower="onScrollToLower"
      >
        <view
          v-for="order in orders"
          :key="order.id"
          class="order-search-card"
          @tap="onOrderTap(order)"
        >
          <view class="order-search-card__head">
            <text class="order-search-card__title">{{ order.product_title }}</text>
            <text
              class="order-search-card__status"
              :class="statusClass(order.status)"
            >
              {{ getOrderStatusLabel(order.status) }}
            </text>
          </view>
          <view class="order-search-card__body">
            <image
              class="order-search-card__thumb"
              :src="order.cover_img || defaultPlaceholder"
              mode="aspectFill"
              lazy-load
            />
            <view class="order-search-card__info">
              <text class="order-search-card__order-no">{{ order.order_no }}</text>
              <text class="order-search-card__sku">{{ order.sku_text }}</text>
            </view>
            <view class="order-search-card__price-col">
              <text class="order-search-card__currency">¥</text>
              <text class="order-search-card__price">{{ formatPrice(order.unit_price) }}</text>
            </view>
          </view>
        </view>

        <view v-if="loadingMore" class="order-search-loadmore">
          <text class="order-search-loadmore__text">加载更多...</text>
        </view>
        <view v-else-if="!hasMore && orders.length > 0" class="order-search-loadmore">
          <text class="order-search-loadmore__text">没有更多了</text>
        </view>
      </scroll-view>

      <view
        v-if="listLoading && orders.length > 0"
        class="order-search-mask"
        @tap.stop
        @touchmove.stop.prevent
      >
        <text class="order-search-mask__text">搜索中...</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import UniIcons from "@/uni_modules/uni-icons/components/uni-icons/uni-icons.vue";
import { fetchOrderList, getOrderStatusLabel, normalizeOrderStatus, OrderStatus } from "@/api/order.js";
import { DS_OUTLINE, DS_PRIMARY } from "@/styles/design-tokens.js";

const DEFAULT_PLACEHOLDER = "/static/shuijiao.jpg";
const PAGE_SIZE = 20;
const ACTION_DEBOUNCE_MS = 300;

const iconPrimaryColor = DS_PRIMARY;
const iconMutedColor = DS_OUTLINE;

function readLayoutMetrics() {
  const info = uni.getSystemInfoSync();
  let navBar = 44;

  // #ifdef MP-WEIXIN
  try {
    const menuButton = uni.getMenuButtonBoundingClientRect();
    navBar = (menuButton.top - (info.statusBarHeight || 0)) * 2 + menuButton.height;
  } catch {
    /* use defaults */
  }
  // #endif

  return {
    statusBarHeight: info.statusBarHeight || 0,
    navBarHeight: navBar,
  };
}

const initialLayout = readLayoutMetrics();

const statusBarHeight = ref(initialLayout.statusBarHeight);
const navBarHeight = ref(initialLayout.navBarHeight);

const keyword = ref("");
const inputFocus = ref(true);
const hasSearched = ref(false);

const orders = ref([]);
const currentPage = ref(1);
const hasMore = ref(true);
const pageLoading = ref(false);
const listLoading = ref(false);
const loadingMore = ref(false);

let actionDebounceTimer = null;

const headerTotalHeight = computed(
  () => statusBarHeight.value + navBarHeight.value + 8
);

const headerStyle = computed(() => ({
  paddingTop: `${statusBarHeight.value}px`,
  height: `${headerTotalHeight.value}px`,
}));

const bodyStyle = computed(() => ({
  paddingTop: `${headerTotalHeight.value}px`,
}));

const defaultPlaceholder = DEFAULT_PLACEHOLDER;

function formatPrice(cents) {
  const yuan = (Number(cents) || 0) / 100;
  return yuan.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function statusClass(status) {
  const value = normalizeOrderStatus(status);
  if (value === OrderStatus.COMPLETED) return "order-search-card__status--success";
  if (
    value === OrderStatus.PENDING_SHIP ||
    value === OrderStatus.PENDING_RECEIVE
  ) {
    return "order-search-card__status--primary";
  }
  if (
    value === OrderStatus.CANCELLED ||
    value === OrderStatus.REFUNDING ||
    value === OrderStatus.REFUNDED
  ) {
    return "order-search-card__status--muted";
  }
  if (value === OrderStatus.PENDING_PAY) return "order-search-card__status--warning";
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
  const { reset = false } = options;
  const kw = keyword.value.trim();
  if (!kw) return;

  if (reset) {
    currentPage.value = 1;
    hasMore.value = true;
    if (orders.value.length === 0) {
      pageLoading.value = true;
    } else {
      listLoading.value = true;
    }
  } else {
    if (!hasMore.value || loadingMore.value) return;
    loadingMore.value = true;
  }

  try {
    const data = await fetchOrderList({
      page: currentPage.value,
      pageSize: PAGE_SIZE,
      tabKey: "all",
      keyword: kw,
    });

    const list = Array.isArray(data.list) ? data.list : [];
    const total = Number(data.total) || 0;

    if (reset) {
      orders.value = list;
    } else {
      orders.value = [...orders.value, ...list];
    }

    hasMore.value = orders.value.length < total;
    hasSearched.value = true;
  } catch (err) {
    uni.showToast({
      title: err.message || "搜索失败",
      icon: "none",
    });
    if (reset) {
      orders.value = [];
    }
  } finally {
    pageLoading.value = false;
    listLoading.value = false;
    loadingMore.value = false;
  }
}

function onBack() {
  runDebounced(() => {
    uni.navigateBack();
  });
}

function clearKeyword() {
  keyword.value = "";
  orders.value = [];
  hasSearched.value = false;
  inputFocus.value = true;
}

function onSearchConfirm() {
  runDebounced(() => {
    const kw = keyword.value.trim();
    if (!kw) {
      uni.showToast({ title: "请输入搜索关键词", icon: "none" });
      return;
    }
    loadOrders({ reset: true });
  });
}

function onScrollToLower() {
  if (!hasMore.value || loadingMore.value || listLoading.value || pageLoading.value) {
    return;
  }
  currentPage.value += 1;
  loadOrders({ reset: false });
}

function onOrderTap(order) {
  runDebounced(() => {
    if (order.product_id) {
      uni.navigateTo({
        url: `/pages/product/detail/index?product_id=${order.product_id}`,
      });
    }
  });
}

onLoad((options) => {
  const initialKeyword = options?.keyword || options?.q || "";
  if (initialKeyword) {
    keyword.value = decodeURIComponent(initialKeyword);
    loadOrders({ reset: true });
  }
});
</script>

<style lang="scss" scoped>
@import "@/styles/design-tokens.scss";

.order-search-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: $ds-surface-container-lowest;
}

.order-search-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding: 0 $ds-container-padding 8px;
  background-color: $ds-surface-container-lowest;
  border-bottom: 1px solid $ds-surface-container;
  box-sizing: border-box;
}

.order-search-header__row {
  height: 100%;
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  gap: 8px;
  padding-bottom: 4px;
}

.order-search-header__back {
  flex-shrink: 0;
  width: $ds-detail-nav-btn-size;
  height: $ds-detail-nav-btn-size;
  display: flex;
  align-items: center;
  justify-content: center;
}

.order-search-header__input-wrap {
  flex: 1;
  min-width: 0;
  height: 36px;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border-radius: $ds-rounded-full;
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
  box-sizing: border-box;
}

.order-search-header__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
}

.order-search-header__placeholder {
  color: $ds-on-surface-variant;
}

.order-search-header__clear {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.order-search-header__confirm {
  flex-shrink: 0;
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-primary;
}

.order-search-body {
  flex: 1;
  min-height: 0;
  position: relative;
  display: flex;
  flex-direction: column;
}

.order-search-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: $ds-card-inner-padding;
}

.order-search-state__text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-outline;
}

.order-search-scroll {
  flex: 1;
  height: 0;
  width: 100%;
  padding-top: 8px;
  box-sizing: border-box;
}

.order-search-card {
  margin: 0 $ds-container-padding $ds-gutter-y;
  padding: $ds-card-inner-padding;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container-lowest;
  border: 1px solid $ds-surface-container;
  box-sizing: border-box;
}

.order-search-card__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.order-search-card__title {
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

.order-search-card__status {
  flex-shrink: 0;
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
}

.order-search-card__status--success {
  color: $ds-tertiary;
}

.order-search-card__status--primary {
  color: $ds-primary;
}

.order-search-card__status--warning {
  color: $ds-tertiary-container;
}

.order-search-card__status--muted {
  color: $ds-outline;
}

.order-search-card__body {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: $ds-gutter-x;
}

.order-search-card__thumb {
  flex-shrink: 0;
  width: $ds-product-image-size;
  height: $ds-product-image-size;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container-low;
}

.order-search-card__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.order-search-card__order-no,
.order-search-card__sku {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.order-search-card__price-col {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: baseline;
}

.order-search-card__currency {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-secondary-container;
}

.order-search-card__price {
  font-size: $ds-font-price-lg-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-price-lg-line-height;
  color: $ds-secondary-container;
}

.order-search-loadmore {
  padding: 12px 0 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.order-search-loadmore__text {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
}

.order-search-mask {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba($ds-inverse-surface, 0.06);
}

.order-search-mask__text {
  padding: 12px 20px;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container-lowest;
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
  box-shadow: $ds-shadow-sm;
}
</style>
