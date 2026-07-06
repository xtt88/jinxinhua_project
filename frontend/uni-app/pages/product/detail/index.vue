<template>
  <view class="detail-page">
    <view v-if="pageLoading" class="detail-loading">
      <text class="detail-loading__text">加载中...</text>
    </view>

    <view v-else-if="pageError" class="detail-loading">
      <text class="detail-loading__text">{{ pageError }}</text>
    </view>

    <template v-else-if="product">
      <view class="detail-nav" :style="navStyle">
        <view class="detail-nav__btn" @tap="onBack">
          <uni-icons type="back" :size="20" :color="navIconColor" />
        </view>
        <view class="detail-nav__btn" @tap="onGoCart">
          <uni-icons type="cart" :size="20" :color="navIconColor" />
        </view>
      </view>

      <scroll-view
        class="detail-scroll"
        scroll-y
        :enhanced="true"
        :show-scrollbar="false"
        :style="scrollStyle"
        @scroll="onScroll"
      >
        <view class="detail-banner" :style="bannerStyle">
          <swiper
            class="detail-banner__swiper"
            :indicator-dots="coverImages.length > 1"
            indicator-color="rgba(27, 28, 28, 0.2)"
            :indicator-active-color="indicatorActiveColor"
            circular
            @change="onSwiperChange"
          >
            <swiper-item
              v-for="(img, index) in coverImages"
              :key="index"
              @tap="onPreviewImage(index)"
            >
              <image
                class="detail-banner__image"
                :src="img"
                mode="aspectFill"
                lazy-load
              />
            </swiper-item>
          </swiper>
        </view>

        <view class="detail-delivery">
          <view class="detail-delivery__left">
            <uni-icons type="shop" :size="14" :color="deliveryIconColor" />
            <text class="detail-delivery__label">送货上门</text>
          </view>
          <text class="detail-delivery__eta">
            预计 {{ shippingHours }} 小时内发货
          </text>
        </view>

        <view class="detail-basic">
          <text class="detail-basic__title">{{ productTitle }}</text>
          <view class="detail-basic__price-row">
            <text class="detail-basic__currency">¥</text>
            <text class="detail-basic__price">{{ displayPriceText }}</text>
          </view>
        </view>

        <view class="detail-section">
          <text class="detail-section__heading">产品细节</text>

          <view
            v-if="useVirtualList"
            class="detail-virtual-spacer"
            :style="{ height: topSpacerHeight + 'px' }"
          />

          <view
            v-for="block in displayBlocks"
            :key="block.key"
            class="detail-block"
          >
            <text
              v-if="block.type === 'text'"
              class="detail-block__text"
            >
              {{ block.content }}
            </text>
            <image
              v-else
              class="detail-block__image"
              :src="block.content"
              mode="widthFix"
              lazy-load
              @tap="onPreviewDetailImage(block.content)"
            />
          </view>

          <view
            v-if="useVirtualList"
            class="detail-virtual-spacer"
            :style="{ height: bottomSpacerHeight + 'px' }"
          />

          <view v-if="contentBlocks.length === 0" class="detail-section__empty">
            <text class="detail-section__empty-text">暂无产品介绍</text>
          </view>
        </view>

        <view class="detail-scroll-spacer" />
      </scroll-view>

      <view class="detail-action-bar" :style="actionBarStyle">
        <view
          v-if="servicePhone"
          class="detail-action-bar__service"
          :class="{ 'detail-action-bar__service--disabled': actionLoading }"
          @tap="onCallService"
        >
          <uni-icons type="phone" :size="20" :color="serviceIconColor" />
          <text class="detail-action-bar__service-text">客服</text>
        </view>

        <view class="detail-action-bar__btns">
          <view
            class="detail-action-bar__cart-btn"
            :class="{ 'detail-action-bar__cart-btn--disabled': actionLoading }"
            @tap="onAddToCartTap"
          >
            <text class="detail-action-bar__cart-btn-text">加入购物车</text>
          </view>
          <view
            class="detail-action-bar__buy-btn"
            :class="{ 'detail-action-bar__buy-btn--disabled': actionLoading }"
            @tap="onBuyNowTap"
          >
            <text class="detail-action-bar__buy-btn-text">立即购买</text>
          </view>
        </view>
      </view>
    </template>

    <view v-if="skuPanelVisible" class="sku-mask" @tap="closeSkuPanel">
      <view class="sku-panel" @tap.stop>
        <view class="sku-panel__header">
          <image
            class="sku-panel__thumb"
            :src="skuPanelThumb"
            mode="aspectFill"
            lazy-load
          />
          <view class="sku-panel__summary">
            <view class="sku-panel__price-row">
              <text class="sku-panel__currency">¥</text>
              <text class="sku-panel__price">{{ skuPanelPriceText }}</text>
            </view>
            <text class="sku-panel__stock">
              {{ selectedSku ? (selectedSku.stock > 0 ? "有货" : "缺货") : "请选择规格" }}
            </text>
          </view>
          <view class="sku-panel__close" @tap="closeSkuPanel">
            <uni-icons type="closeempty" :size="18" :color="closeIconColor" />
          </view>
        </view>

        <view v-if="skuPanelLoading" class="sku-panel__loading">
          <text class="sku-panel__loading-text">加载规格中...</text>
        </view>

        <scroll-view
          v-else
          class="sku-panel__body"
          scroll-y
          :show-scrollbar="false"
        >
          <view
            v-for="dimension in specDimensions"
            :key="dimension.key"
            class="sku-spec"
          >
            <text class="sku-spec__title">{{ dimension.key }}</text>
            <view class="sku-spec__options">
              <view
                v-for="option in dimension.values"
                :key="option.value"
                class="sku-spec__chip"
                :class="{
                  'sku-spec__chip--active': isSpecSelected(dimension.key, option.value),
                  'sku-spec__chip--disabled': isSpecDisabled(dimension.key, option.value),
                }"
                @tap="onSpecSelect(dimension.key, option.value)"
              >
                <text
                  class="sku-spec__chip-text"
                  :class="{
                    'sku-spec__chip-text--active': isSpecSelected(dimension.key, option.value),
                    'sku-spec__chip-text--disabled': isSpecDisabled(dimension.key, option.value),
                  }"
                >
                  {{ option.name }}
                </text>
              </view>
            </view>
          </view>
        </scroll-view>

        <view
          class="sku-panel__confirm"
          :class="{
            'sku-panel__confirm--disabled': !canConfirmSku || actionLoading,
          }"
          @tap="onSkuConfirm"
        >
          <text class="sku-panel__confirm-text">{{ skuConfirmText }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import UniIcons from "@/uni_modules/uni-icons/components/uni-icons/uni-icons.vue";
import { fetchProductDetail } from "@/api/product.js";
import { addCartItem } from "@/api/cart.js";
import {
  DS_DETAIL_ACTION_BAR_HEIGHT,
  DS_DETAIL_CONTENT_BLOCK_HEIGHT,
  DS_ON_SURFACE,
  DS_ON_SURFACE_VARIANT,
  DS_OUTLINE,
  DS_PRIMARY,
  DS_SECONDARY_CONTAINER,
  DS_TABBAR_HEIGHT,
} from "@/styles/design-tokens.js";

const DEFAULT_PLACEHOLDER = "/static/shuijiao.jpg";
const ACTION_DEBOUNCE_MS = 300;
const VIRTUAL_THRESHOLD = 16;
const VIRTUAL_BUFFER = 3;
const SKU_PANEL_LOADING_MS = 200;

const navIconColor = DS_ON_SURFACE;
const deliveryIconColor = DS_PRIMARY;
const indicatorActiveColor = DS_ON_SURFACE;
const serviceIconColor = DS_ON_SURFACE_VARIANT;
const closeIconColor = DS_OUTLINE;

const productId = ref(null);
const product = ref(null);
const pageLoading = ref(false);
const pageError = ref("");
const actionLoading = ref(false);
const scrollTop = ref(0);
const currentSwiperIndex = ref(0);
const windowWidth = ref(375);
const safeAreaBottom = ref(0);

const skuPanelVisible = ref(false);
const skuPanelLoading = ref(false);
const skuAction = ref("cart");
const selectedSpecs = ref({});

let actionDebounceTimer = null;
let skuPanelLoadingTimer = null;

const coverImages = computed(() => {
  const images = product.value?.cover_images;
  if (Array.isArray(images) && images.length > 0) {
    return images;
  }
  return [DEFAULT_PLACEHOLDER];
});

const productTitle = computed(() => {
  if (!product.value) return "";
  const brand = product.value.brand_name || "";
  const name = product.value.product_name || "";
  if (brand && name) return `${brand} ${name}`;
  return brand || name;
});

const shippingHours = computed(() => {
  const hours = Number(product.value?.shipping_hours);
  return Number.isFinite(hours) && hours > 0 ? hours : 48;
});

const servicePhone = computed(() => {
  const phone = product.value?.service_phone;
  return phone ? String(phone).trim() : "";
});

const displayPriceCents = computed(() => {
  if (selectedSku.value) {
    return selectedSku.value.price;
  }
  return product.value?.min_price || 0;
});

const displayPriceText = computed(() => formatPrice(displayPriceCents.value));

const contentBlocks = computed(() => buildContentBlocks(product.value));

const useVirtualList = computed(
  () => contentBlocks.value.length > VIRTUAL_THRESHOLD
);

const virtualStartIndex = computed(() => {
  if (!useVirtualList.value) return 0;
  return Math.max(
    0,
    Math.floor(scrollTop.value / DS_DETAIL_CONTENT_BLOCK_HEIGHT) - VIRTUAL_BUFFER
  );
});

const virtualEndIndex = computed(() => {
  if (!useVirtualList.value) return contentBlocks.value.length;
  const visibleCount = Math.ceil(640 / DS_DETAIL_CONTENT_BLOCK_HEIGHT);
  return Math.min(
    contentBlocks.value.length,
    virtualStartIndex.value + visibleCount + VIRTUAL_BUFFER * 2
  );
});

const displayBlocks = computed(() => {
  if (!useVirtualList.value) {
    return contentBlocks.value;
  }
  return contentBlocks.value.slice(virtualStartIndex.value, virtualEndIndex.value);
});

const topSpacerHeight = computed(
  () => virtualStartIndex.value * DS_DETAIL_CONTENT_BLOCK_HEIGHT
);

const bottomSpacerHeight = computed(() => {
  if (!useVirtualList.value) return 0;
  return (
    (contentBlocks.value.length - virtualEndIndex.value) *
    DS_DETAIL_CONTENT_BLOCK_HEIGHT
  );
});

const specDimensions = computed(() => buildSpecDimensions(product.value));

const selectedSku = computed(() => findSkuBySpecs(product.value, selectedSpecs.value));

const canConfirmSku = computed(() => {
  if (!selectedSku.value) return false;
  return selectedSku.value.stock > 0;
});

const skuPanelThumb = computed(() => {
  if (selectedSku.value?.images?.length) {
    return selectedSku.value.images[0];
  }
  return coverImages.value[0];
});

const skuPanelPriceText = computed(() => {
  if (selectedSku.value) {
    return formatPrice(selectedSku.value.price);
  }
  return formatPrice(product.value?.min_price || 0);
});

const skuConfirmText = computed(() =>
  skuAction.value === "buy" ? "确认购买" : "确认加入购物车"
);

const actionBarTotalHeight = computed(
  () => DS_DETAIL_ACTION_BAR_HEIGHT + safeAreaBottom.value
);

const scrollStyle = computed(() => ({
  paddingBottom: `${actionBarTotalHeight.value}px`,
}));

const bannerStyle = computed(() => ({
  width: "100%",
  height: `${windowWidth.value}px`,
}));

const navStyle = computed(() => ({
  paddingTop: `${statusBarHeight.value + 8}px`,
}));

const actionBarStyle = computed(() => ({
  paddingBottom: `${safeAreaBottom.value}px`,
  height: `${actionBarTotalHeight.value}px`,
}));

const statusBarHeight = ref(0);

function readLayoutMetrics() {
  const info = uni.getSystemInfoSync();
  windowWidth.value = info.windowWidth || 375;
  statusBarHeight.value = info.statusBarHeight || 0;
  safeAreaBottom.value = info.safeAreaInsets?.bottom || 0;
}

function formatPrice(cents) {
  const yuan = (Number(cents) || 0) / 100;
  const fixed = yuan % 1 === 0 ? yuan.toFixed(0) : yuan.toFixed(2);
  const parts = fixed.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return parts.join(".");
}

// ========== SKU 规格选择（内联 Mock 逻辑，避免外部模块依赖）==========

function resolveSpecKeys(detail) {
  const fromProduct = Array.isArray(detail?.attribute_keys)
    ? detail.attribute_keys.filter(Boolean)
    : [];
  if (fromProduct.length > 0) return fromProduct;

  const skus = Array.isArray(detail?.skus) ? detail.skus : [];
  const keys = [];
  const keySet = new Set();
  skus.forEach((sku) => {
    Object.keys(sku.attributes || {}).forEach((key) => {
      if (!keySet.has(key)) {
        keySet.add(key);
        keys.push(key);
      }
    });
  });
  return keys;
}

function buildSpecDimensions(detail) {
  if (!detail) return [];
  const keys = resolveSpecKeys(detail);
  const skus = Array.isArray(detail.skus) ? detail.skus : [];

  return keys.map((key) => {
    const valueSet = new Set();
    skus.forEach((sku) => {
      const value = sku.attributes?.[key];
      if (value != null && value !== "") {
        valueSet.add(String(value));
      }
    });
    return {
      key,
      values: Array.from(valueSet).map((value) => ({ name: value, value })),
    };
  });
}

function findSkuBySpecs(detail, specs) {
  if (!detail) return null;
  const keys = resolveSpecKeys(detail);
  const skus = Array.isArray(detail.skus) ? detail.skus : [];

  if (keys.length === 0) {
    return skus.find((sku) => Number(sku.stock) > 0) || skus[0] || null;
  }

  const allSelected = keys.every((key) => {
    const value = specs[key];
    return value != null && value !== "";
  });
  if (!allSelected) return null;

  return (
    skus.find((sku) =>
      keys.every((key) => sku.attributes?.[key] === specs[key])
    ) || null
  );
}

/** 按钮可点：存在 stock>0 且与已选规格兼容的 SKU */
function isSpecOptionAvailable(detail, selectedSpecs, specKey, specValue) {
  const skus = Array.isArray(detail?.skus) ? detail.skus : [];
  const keys = resolveSpecKeys(detail);

  return skus.some((sku) => {
    const attrs = sku.attributes || {};
    if (attrs[specKey] !== specValue) return false;
    if (Number(sku.stock) <= 0) return false;
    for (const key of keys) {
      if (key === specKey) continue;
      const selected = selectedSpecs[key];
      if (selected && attrs[key] !== selected) return false;
    }
    return true;
  });
}

function sanitizeSelectedSpecs(detail, specs) {
  const next = { ...specs };
  resolveSpecKeys(detail).forEach((key) => {
    const value = next[key];
    if (!value || !isSpecOptionAvailable(detail, next, key, value)) {
      delete next[key];
    }
  });
  return next;
}

/** Mock：自动选中第一个有库存的 SKU 对应规格 */
function mockSelectSku() {
  const detail = product.value;
  if (!detail) return;

  const skus = Array.isArray(detail.skus) ? detail.skus : [];
  const firstAvailable = skus.find((sku) => Number(sku.stock) > 0);
  if (!firstAvailable) return;

  const specs = {};
  resolveSpecKeys(detail).forEach((key) => {
    const value = firstAvailable.attributes?.[key];
    if (value != null && value !== "") {
      specs[key] = String(value);
    }
  });
  selectedSpecs.value = specs;
}

function buildContentBlocks(detail) {
  if (!detail) return [];
  const blocks = [];
  const description = detail.description ? String(detail.description) : "";
  const paragraphs = description
    .split(/\n+/)
    .map((item) => item.trim())
    .filter(Boolean);

  paragraphs.forEach((paragraph, index) => {
    blocks.push({
      key: `text-${index}`,
      type: "text",
      content: paragraph,
    });
  });

  const detailImages = Array.isArray(detail.detail_images)
    ? detail.detail_images
    : [];
  detailImages.forEach((url, index) => {
    if (url) {
      blocks.push({
        key: `image-${index}`,
        type: "image",
        content: url,
      });
    }
  });

  return blocks;
}

function isSpecSelected(key, value) {
  return selectedSpecs.value[key] === value;
}

/**
 * 按钮是否禁用：仅当「当前已选 + 该候选值」下不存在 stock>0 的 SKU 时禁用
 * 注意：未选满全部维度时也可点击，不要求一次性选齐
 */
function isSpecDisabled(key, value) {
  if (!product.value) return true;
  return !isSpecOptionAvailable(
    product.value,
    selectedSpecs.value,
    key,
    value
  );
}

function onSpecSelect(key, value) {
  if (isSpecDisabled(key, value)) return;
  // 更新选中项并联动清理不兼容的已选规格
  selectedSpecs.value = sanitizeSelectedSpecs(product.value, {
    ...selectedSpecs.value,
    [key]: value,
  });
}

function onScroll(event) {
  scrollTop.value = event.detail?.scrollTop || 0;
}

function onSwiperChange(event) {
  currentSwiperIndex.value = event.detail?.current || 0;
}

function onPreviewImage(index) {
  uni.previewImage({
    current: coverImages.value[index],
    urls: coverImages.value,
  });
}

function onPreviewDetailImage(url) {
  const imageUrls = contentBlocks.value
    .filter((block) => block.type === "image")
    .map((block) => block.content);
  uni.previewImage({
    current: url,
    urls: imageUrls.length > 0 ? imageUrls : [url],
  });
}

function onBack() {
  uni.navigateBack();
}

function onGoCart() {
  uni.switchTab({ url: "/pages/cart/index" });
}

function onCallService() {
  if (actionLoading.value || !servicePhone.value) return;
  uni.makePhoneCall({ phoneNumber: servicePhone.value });
}

function runDebouncedAction(fn) {
  if (actionDebounceTimer) return;
  fn();
  actionDebounceTimer = setTimeout(() => {
    actionDebounceTimer = null;
  }, ACTION_DEBOUNCE_MS);
}

function openSkuPanel(action) {
  skuAction.value = action;
  skuPanelVisible.value = true;
  skuPanelLoading.value = true;
  selectedSpecs.value = {};

  if (skuPanelLoadingTimer) {
    clearTimeout(skuPanelLoadingTimer);
  }
  skuPanelLoadingTimer = setTimeout(() => {
    skuPanelLoading.value = false;
    skuPanelLoadingTimer = null;
    // 打开面板后预选第一个有货 SKU，让价格/库存立即展示
    mockSelectSku();
  }, SKU_PANEL_LOADING_MS);
}

function closeSkuPanel() {
  if (actionLoading.value) return;
  skuPanelVisible.value = false;
  skuPanelLoading.value = false;
  if (skuPanelLoadingTimer) {
    clearTimeout(skuPanelLoadingTimer);
    skuPanelLoadingTimer = null;
  }
}

function onAddToCartTap() {
  if (actionLoading.value) return;
  runDebouncedAction(() => openSkuPanel("cart"));
}

function onBuyNowTap() {
  if (actionLoading.value) return;
  runDebouncedAction(() => openSkuPanel("buy"));
}

async function addToCart(selectedSku, quantity = 1) {
  if (!selectedSku?.id) {
    throw new Error("请选择商品规格");
  }
  if (Number(selectedSku.stock) <= 0) {
    throw new Error("所选规格缺货");
  }
  return addCartItem({
    product_id: productId.value,
    sku_id: selectedSku.id,
    quantity,
  });
}

async function onSkuConfirm() {
  if (!canConfirmSku.value || actionLoading.value) {
    if (!selectedSku.value) {
      uni.showToast({ title: "请选择规格", icon: "none" });
    } else if (selectedSku.value.stock <= 0) {
      uni.showToast({ title: "所选规格缺货", icon: "none" });
    }
    return;
  }

  actionLoading.value = true;
  try {
    if (skuAction.value === "cart") {
      await addToCart(selectedSku.value, 1);
      uni.showToast({ title: "已加入购物车", icon: "success" });
      closeSkuPanel();
      return;
    }

    const query = [
      `product_id=${productId.value}`,
      `sku_id=${selectedSku.value.id}`,
      `quantity=1`,
    ].join("&");
    uni.navigateTo({ url: `/pages/cart/confirm/index?${query}` });
    closeSkuPanel();
  } catch (err) {
    uni.showToast({
      title: err.message || "操作失败",
      icon: "none",
    });
  } finally {
    actionLoading.value = false;
  }
}

async function loadProductDetail(id) {
  pageLoading.value = true;
  pageError.value = "";
  product.value = null;
  try {
    const data = await fetchProductDetail(id);
    product.value = data;
  } catch (err) {
    pageError.value = err.message || "商品加载失败";
    uni.showToast({
      title: pageError.value,
      icon: "none",
    });
    setTimeout(() => {
      uni.navigateBack();
    }, 1500);
  } finally {
    pageLoading.value = false;
  }
}

onLoad((options) => {
  readLayoutMetrics();
  const id = options?.product_id || options?.id;
  productId.value = Number(id);
  const openSku = options?.open_sku;
  if (!productId.value) {
    uni.showToast({ title: "缺少商品 ID", icon: "none" });
    setTimeout(() => uni.navigateBack(), 1500);
    return;
  }
  loadProductDetail(productId.value).then(() => {
    if (openSku === "cart") {
      openSkuPanel("cart");
    }
  });
});
</script>

<style lang="scss" scoped>
@use "sass:color";
@import "@/styles/design-tokens.scss";

.detail-page {
  min-height: 100vh;
  background-color: $ds-surface-container-lowest;
}

.detail-loading {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: $ds-surface-container-lowest;
}

.detail-loading__text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface-variant;
}

.detail-scroll {
  height: 100vh;
  box-sizing: border-box;
}

.detail-banner {
  position: relative;
  overflow: hidden;
  border-radius: 0 0 $ds-detail-banner-radius $ds-detail-banner-radius;
  background-color: $ds-surface-container-low;
}

.detail-banner__swiper,
.detail-banner__image {
  width: 100%;
  height: 100%;
}

.detail-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding-left: $ds-container-padding;
  padding-right: $ds-container-padding;
  box-sizing: border-box;
  pointer-events: none;
}

.detail-nav__btn {
  width: $ds-detail-nav-btn-size;
  height: $ds-detail-nav-btn-size;
  border-radius: $ds-rounded-full;
  background-color: color.change($ds-surface-container-lowest, $alpha: 0.88);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
}

.detail-delivery {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  height: $ds-detail-delivery-bar-height;
  padding: 0 $ds-card-inner-padding;
  background-color: $ds-surface-container-low;
  border-bottom: 1px solid $ds-surface-container;
}

.detail-delivery__left {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
}

.detail-delivery__label {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface;
}

.detail-delivery__eta {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.detail-basic {
  padding: $ds-card-inner-padding;
  background-color: $ds-surface-container-lowest;
  border-bottom: 1px solid $ds-surface-container;
}

.detail-basic__title {
  display: block;
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.detail-basic__price-row {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  margin-top: $ds-gutter-x;
}

.detail-basic__currency {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-secondary-container;
  margin-right: 2px;
}

.detail-basic__price {
  font-size: $ds-font-price-lg-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-price-lg-line-height;
  color: $ds-secondary-container;
}

.detail-section {
  padding: $ds-card-inner-padding;
  background-color: $ds-surface-container-lowest;
}

.detail-section__heading {
  display: block;
  margin-bottom: $ds-gutter-y;
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.detail-block__text {
  display: block;
  margin-bottom: $ds-gutter-y;
  font-size: $ds-font-product-title-size;
  font-weight: $ds-font-product-title-weight;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface-variant;
}

.detail-block__image {
  display: block;
  width: 100%;
  margin-bottom: $ds-gutter-y;
  border-radius: $ds-rounded-default;
}

.detail-section__empty {
  padding: $ds-gutter-y 0;
}

.detail-section__empty-text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-outline;
}

.detail-scroll-spacer {
  height: $ds-tabbar-height;
}

.detail-action-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  flex-direction: row;
  align-items: center;
  padding-left: $ds-container-padding;
  padding-right: $ds-container-padding;
  box-sizing: border-box;
  background-color: $ds-surface-container-lowest;
  border-top: 1px solid $ds-surface-container;
  box-shadow: $ds-shadow-sm;
}

.detail-action-bar__service {
  flex-shrink: 0;
  width: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin-right: $ds-gutter-x;
}

.detail-action-bar__service--disabled {
  opacity: 0.5;
}

.detail-action-bar__service-text {
  margin-top: 2px;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.detail-action-bar__btns {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  gap: $ds-gutter-x;
}

.detail-action-bar__cart-btn,
.detail-action-bar__buy-btn {
  flex: 1;
  height: $ds-detail-action-btn-height;
  border-radius: $ds-rounded-default;
  display: flex;
  align-items: center;
  justify-content: center;
}

.detail-action-bar__cart-btn {
  background-color: $ds-surface-container-high;
}

.detail-action-bar__buy-btn {
  background-color: $ds-secondary-container;
}

.detail-action-bar__cart-btn--disabled,
.detail-action-bar__buy-btn--disabled {
  opacity: 0.5;
}

.detail-action-bar__cart-btn-text {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.detail-action-bar__buy-btn-text {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-secondary-container;
}

.sku-mask {
  position: fixed;
  inset: 0;
  z-index: 50;
  background-color: color.change($ds-inverse-surface, $alpha: 0.45);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.sku-panel {
  max-height: 72vh;
  background-color: $ds-surface-container-lowest;
  border-radius: $ds-rounded-lg $ds-rounded-lg 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.sku-panel__header {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  padding: $ds-card-inner-padding;
  border-bottom: 1px solid $ds-surface-container;
}

.sku-panel__thumb {
  width: 80px;
  height: 80px;
  border-radius: $ds-rounded-default;
  flex-shrink: 0;
  background-color: $ds-surface-container-low;
}

.sku-panel__summary {
  flex: 1;
  min-width: 0;
  margin-left: $ds-gutter-x;
}

.sku-panel__price-row {
  display: flex;
  flex-direction: row;
  align-items: baseline;
}

.sku-panel__currency {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  color: $ds-secondary-container;
  margin-right: 2px;
}

.sku-panel__price {
  font-size: $ds-font-price-lg-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-price-lg-line-height;
  color: $ds-secondary-container;
}

.sku-panel__stock {
  display: block;
  margin-top: 6px;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.sku-panel__close {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sku-panel__loading {
  padding: 48px 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sku-panel__loading-text {
  font-size: $ds-font-product-title-size;
  color: $ds-on-surface-variant;
}

.sku-panel__body {
  flex: 1;
  min-height: 0;
  max-height: 40vh;
  padding: 0 $ds-card-inner-padding $ds-card-inner-padding;
  box-sizing: border-box;
}

.sku-spec {
  margin-top: $ds-gutter-y;
}

.sku-spec__title {
  display: block;
  margin-bottom: $ds-gutter-x;
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.sku-spec__options {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: $ds-gutter-x;
}

.sku-spec__chip {
  padding: 6px 12px;
  border-radius: $ds-rounded-full;
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
}

.sku-spec__chip--active {
  border-color: $ds-primary;
  background-color: color.change($ds-primary, $alpha: 0.08);
}

.sku-spec__chip--disabled {
  opacity: 0.4;
}

.sku-spec__chip-text {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface;
}

.sku-spec__chip-text--active {
  color: $ds-primary;
  font-weight: $ds-font-category-active-weight;
}

.sku-spec__chip-text--disabled {
  color: $ds-outline;
}

.sku-panel__confirm {
  margin: $ds-container-padding;
  height: $ds-detail-action-btn-height;
  border-radius: $ds-rounded-default;
  background-color: $ds-secondary-container;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sku-panel__confirm--disabled {
  opacity: 0.5;
}

.sku-panel__confirm-text {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-secondary-container;
}
</style>
