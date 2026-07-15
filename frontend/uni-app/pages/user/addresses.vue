<template>
  <view class="addr-page">
    <view class="addr-header" :style="headerStyle">
      <view class="addr-header__body">
        <view class="addr-header__side">
          <view class="addr-header__btn" @tap="onBack">
            <uni-icons type="back" :size="20" :color="iconColor" />
          </view>
        </view>
        <text class="addr-header__title">收货地址</text>
        <view
          class="addr-header__side addr-header__side--right"
          :style="{ width: headerSideWidth + 'px' }"
        >
          <text class="addr-header__add" @tap="onAddTap">新增地址</text>
        </view>
      </view>
    </view>

    <view v-if="pageLoading" class="addr-loading">
      <text class="addr-loading__text">加载中...</text>
    </view>

    <template v-else>
      <scroll-view
        class="addr-scroll"
        scroll-y
        :enhanced="true"
        :show-scrollbar="false"
        :style="scrollStyle"
      >
        <view v-if="addressList.length === 0" class="addr-empty">
          <text class="addr-empty__text">暂无收货地址，请添加</text>
        </view>

        <view
          v-for="address in addressList"
          :key="address.id"
          class="addr-card"
          :class="{ 'addr-card--active': selectedId === address.id }"
          @tap="onSelect(address)"
        >
          <view class="addr-card__body">
            <text class="addr-card__region">{{ buildRegionText(address) }}</text>
            <text class="addr-card__detail">{{ address.detail }}</text>
            <view class="addr-card__contact">
              <text class="addr-card__name">{{ address.name }}</text>
              <view v-if="address.is_default" class="addr-card__tag">
                <text class="addr-card__tag-text">默认</text>
              </view>
              <text class="addr-card__phone">{{ displayPhone(address.phone) }}</text>
            </view>
          </view>

          <view class="addr-card__actions">
            <view
              v-if="selectedId === address.id"
              class="addr-card__check"
            >
              <uni-icons type="checkmarkempty" :size="18" :color="primaryColor" />
            </view>
            <view class="addr-card__edit" @tap.stop="onEditTap(address)">
              <uni-icons type="compose" :size="18" :color="mutedIconColor" />
            </view>
          </view>
        </view>

        <view class="addr-scroll-spacer" />
      </scroll-view>
    </template>

    <address-edit-popup
      v-model:visible="editPopupVisible"
      :address="editingAddress"
      @saved="onAddressSaved"
    />
  </view>
</template>

<script setup>
import { computed, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import UniIcons from "@/uni_modules/uni-icons/components/uni-icons/uni-icons.vue";
import AddressEditPopup from "@/components/address-edit-popup.vue";
import {
  fetchAddressList,
  maskPhone,
  ORDER_ADDRESS_SELECT_KEY,
} from "@/api/order.js";
import {
  DS_ON_SURFACE,
  DS_OUTLINE,
  DS_PRIMARY,
} from "@/styles/design-tokens.js";

const NAV_BAR_EXTRA_BOTTOM = 8;
const ACTION_DEBOUNCE_MS = 300;

const iconColor = DS_ON_SURFACE;
const primaryColor = DS_PRIMARY;
const mutedIconColor = DS_OUTLINE;

function readLayoutMetrics() {
  const info = uni.getSystemInfoSync();
  let navBar = 44;
  let sideWidth = 88;

  // #ifdef MP-WEIXIN
  try {
    const menuButton = uni.getMenuButtonBoundingClientRect();
    navBar =
      (menuButton.top - (info.statusBarHeight || 0)) * 2 + menuButton.height;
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

const pageLoading = ref(false);
const addressList = ref([]);
const selectedId = ref(null);
const editPopupVisible = ref(false);
const editingAddress = ref(null);

let actionDebounceTimer = null;
let eventChannel = null;
let skipNextShowRefresh = true;

const headerTotalHeight = computed(
  () => statusBarHeight.value + navBarHeight.value + NAV_BAR_EXTRA_BOTTOM
);

const headerStyle = computed(() => ({
  paddingTop: `${statusBarHeight.value}px`,
  height: `${headerTotalHeight.value}px`,
}));

const scrollStyle = computed(() => ({
  paddingTop: `${headerTotalHeight.value}px`,
  paddingBottom: `${safeAreaBottom.value + 16}px`,
}));

function runDebounced(fn) {
  if (actionDebounceTimer) return;
  actionDebounceTimer = setTimeout(() => {
    actionDebounceTimer = null;
  }, ACTION_DEBOUNCE_MS);
  fn();
}

function buildRegionText(address) {
  if (!address) return "";
  return [address.province, address.city, address.district]
    .filter(Boolean)
    .join(" ");
}

function displayPhone(phone) {
  const str = String(phone || "");
  if (str.includes("*")) return str;
  return maskPhone(str);
}

function resolveDefaultSelectedId(list, preferredId) {
  if (preferredId && list.some((row) => row.id === preferredId)) {
    return preferredId;
  }
  const defaultRow = list.find((row) => row.is_default);
  if (defaultRow) return defaultRow.id;
  return list[0]?.id ?? null;
}

async function loadList(options = {}) {
  const { preserveSelection = true } = options;
  pageLoading.value = true;
  try {
    const list = await fetchAddressList();
    addressList.value = Array.isArray(list) ? list : [];
    const preferred = preserveSelection ? selectedId.value : null;
    selectedId.value = resolveDefaultSelectedId(
      addressList.value,
      preferred
    );
  } catch (err) {
    addressList.value = [];
    uni.showToast({
      title: err?.message || "地址加载失败",
      icon: "none",
    });
  } finally {
    pageLoading.value = false;
  }
}

function persistSelection(id) {
  try {
    uni.setStorageSync(ORDER_ADDRESS_SELECT_KEY, String(id));
  } catch {
    /* ignore */
  }
  if (eventChannel && typeof eventChannel.emit === "function") {
    eventChannel.emit("onAddressSelected", { id });
  }
}

function onBack() {
  uni.navigateBack({
    fail() {
      uni.switchTab({ url: "/pages/cart/index" });
    },
  });
}

function onSelect(address) {
  if (!address?.id) return;
  selectedId.value = address.id;

  // 从订单确认页进入时：选中后回传并返回
  if (eventChannel) {
    runDebounced(() => {
      persistSelection(address.id);
      uni.navigateBack({
        fail() {
          uni.showToast({ title: "返回失败", icon: "none" });
        },
      });
    });
  }
}

function onAddTap() {
  runDebounced(() => {
    editingAddress.value = null;
    editPopupVisible.value = true;
  });
}

function onEditTap(address) {
  runDebounced(() => {
    if (!address?.id) return;
    editingAddress.value = { ...address };
    editPopupVisible.value = true;
  });
}

async function onAddressSaved(payload) {
  const createdId = payload?.address?.id;
  skipNextShowRefresh = true;
  await loadList({ preserveSelection: true });
  if (createdId) {
    selectedId.value = createdId;
  }
}

onLoad((options) => {
  const metrics = readLayoutMetrics();
  statusBarHeight.value = metrics.statusBarHeight;
  navBarHeight.value = metrics.navBarHeight;
  headerSideWidth.value = metrics.headerSideWidth;
  safeAreaBottom.value = metrics.safeAreaBottom;

  const selectedFromQuery = options?.selected_id
    ? Number(options.selected_id)
    : null;
  if (selectedFromQuery) {
    selectedId.value = selectedFromQuery;
  }

  try {
    const pages = getCurrentPages();
    const current = pages[pages.length - 1];
    if (current && typeof current.getOpenerEventChannel === "function") {
      eventChannel = current.getOpenerEventChannel();
    }
  } catch {
    eventChannel = null;
  }

  skipNextShowRefresh = true;
  loadList({ preserveSelection: true });
});

onShow(() => {
  if (skipNextShowRefresh) {
    skipNextShowRefresh = false;
    return;
  }
  loadList({ preserveSelection: true });
});
</script>

<style lang="scss" scoped>
@use "sass:color";
@import "@/styles/design-tokens.scss";

.addr-page {
  min-height: 100vh;
  background-color: $ds-surface-container-low;
}

.addr-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  background-color: $ds-surface-container-lowest;
  box-sizing: border-box;
}

.addr-header__body {
  height: 100%;
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 0 $ds-container-padding;
  box-sizing: border-box;
}

.addr-header__side {
  width: 44px;
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.addr-header__side--right {
  justify-content: flex-end;
}

.addr-header__btn {
  width: $ds-detail-nav-btn-size;
  height: $ds-detail-nav-btn-size;
  display: flex;
  align-items: center;
  justify-content: center;
}

.addr-header__title {
  flex: 1;
  text-align: center;
  font-size: $ds-font-nav-title-size;
  font-weight: $ds-font-nav-title-weight;
  line-height: $ds-font-nav-title-line-height;
  color: $ds-on-surface;
}

.addr-header__add {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-primary;
  white-space: nowrap;
}

.addr-loading {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: $ds-surface-container-low;
}

.addr-loading__text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface-variant;
}

.addr-scroll {
  height: 100vh;
  box-sizing: border-box;
  padding-left: $ds-container-padding;
  padding-right: $ds-container-padding;
}

.addr-empty {
  margin-top: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.addr-empty__text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-outline;
}

.addr-card {
  margin-top: $ds-gutter-y;
  padding: $ds-card-inner-padding;
  border-radius: 10px;
  background-color: $ds-surface-container-lowest;
  box-shadow: $ds-shadow-sm;
  display: flex;
  flex-direction: row;
  align-items: stretch;
  border: 1px solid transparent;
  box-sizing: border-box;
}

.addr-card--active {
  border-color: $ds-primary;
  background-color: color.change($ds-primary, $alpha: 0.04);
}

.addr-card:active {
  transform: scale(0.98);
}

.addr-card__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.addr-card__region {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
}

.addr-card__detail {
  margin-top: 8px;
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.addr-card__contact {
  margin-top: 12px;
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
}

.addr-card__name,
.addr-card__phone {
  font-size: $ds-font-product-title-size;
  font-weight: $ds-font-product-title-weight;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface-variant;
}

.addr-card__phone {
  margin-left: 8px;
}

.addr-card__tag {
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: $ds-rounded-default;
  background-color: $ds-tertiary-container;
  display: flex;
  align-items: center;
  justify-content: center;
}

.addr-card__tag-text {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-tertiary;
}

.addr-card__actions {
  flex-shrink: 0;
  margin-left: $ds-gutter-x;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
}

.addr-card__check,
.addr-card__edit {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.addr-scroll-spacer {
  height: $ds-gutter-y;
}
</style>
