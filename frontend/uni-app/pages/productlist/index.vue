<template>
  <view class="product-list-page">
    <!-- 顶部标题栏（全宽固定） -->
    <view class="page-header" :style="{ paddingTop: statusBarHeight + 'px' }">
      <text class="page-title">分类</text>
      <view class="search-btn" @tap="onSearchTap">
        <uni-icons type="search" :size="20" :color="iconMutedColor" />
      </view>
    </view>

    <!-- 中间内容区域：左右两列独立布局 -->
    <view class="page-body">
      <!-- 左列：分类导航 -->
      <scroll-view
        class="sidebar"
        scroll-y
        :scroll-x="false"
        :enhanced="true"
        :show-scrollbar="false"
      >
        <view v-if="categoryLoading" class="sidebar-loading">
          <text class="sidebar-loading__text">加载中...</text>
        </view>
        <template v-else>
          <view
            v-for="item in categoryTree"
            :key="item.id"
            class="sidebar-item"
            :class="{ 'sidebar-item--active': item.id === selectedCategoryId }"
            @tap="onCategorySelect(item)"
          >
            <view
              class="sidebar-item__indicator"
              :class="{ 'sidebar-item__indicator--active': item.id === selectedCategoryId }"
            />
            <text
              class="sidebar-item__text"
              :class="{ 'sidebar-item__text--active': item.id === selectedCategoryId }"
            >
              {{ item.name }}
            </text>
          </view>
        </template>
      </scroll-view>

      <!-- 右列：tab 栏 + 商品列表 -->
      <view class="main-panel">
        <scroll-view
          v-if="subCategories.length > 0"
          class="brand-nav"
          scroll-x
          :scroll-y="false"
          :enable-flex="true"
          :show-scrollbar="false"
        >
          <view class="brand-nav__track" :style="brandNavTrackStyle">
            <view
              class="brand-chip"
              :class="{ 'brand-chip--active': selectedSubCategoryId === null }"
              @tap="onSubCategorySelect(null)"
            >
              <text
                class="brand-chip__text"
                :class="{ 'brand-chip__text--active': selectedSubCategoryId === null }"
              >
                全部
              </text>
            </view>
            <view
              v-for="sub in subCategories"
              :key="sub.id"
              class="brand-chip"
              :class="{ 'brand-chip--active': selectedSubCategoryId === sub.id }"
              @tap="onSubCategorySelect(sub.id)"
            >
              <text
                class="brand-chip__text"
                :class="{ 'brand-chip__text--active': selectedSubCategoryId === sub.id }"
              >
                {{ sub.name }}
              </text>
            </view>
          </view>
        </scroll-view>

        <scroll-view
          class="product-scroll"
          scroll-y
          :show-scrollbar="false"
          :lower-threshold="80"
          @scrolltolower="loadMore"
        >
        <view v-if="loading && products.length === 0" class="state-box">
          <text class="state-text">加载中...</text>
        </view>

        <view v-else-if="!loading && products.length === 0" class="state-box">
          <text class="state-text">该分类暂无商品</text>
        </view>

        <view v-else class="product-groups">
          <view
            v-for="group in groupedProducts"
            :key="group.brand_name"
            class="brand-group"
          >
            <text class="brand-group__title">{{ group.brand_name }}</text>
            <view class="brand-group__list">
              <view
                v-for="product in group.items"
                :key="product.id"
                class="product-item"
                hover-class="product-item--hover"
              >
                <image
                  class="product-item__image"
                  :src="productImage(product)"
                  mode="aspectFill"
                  lazy-load
                />
                <view class="product-item__info">
                  <text class="product-item__name">
                    {{ productTitle(product) }}
                  </text>
                  <view class="product-item__price-row">
                    <text class="product-item__currency">¥</text>
                    <text class="product-item__price">
                      {{ formatPrice(product.min_price) }}
                    </text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-if="products.length > 0" class="list-footer">
          <text v-if="loadingMore" class="list-footer__text">加载中...</text>
          <text v-else-if="allLoaded" class="list-footer__text">已加载全部</text>
        </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import UniIcons from "@/uni_modules/uni-icons/components/uni-icons/uni-icons.vue";
import { fetchCategoryTree, fetchProductList } from "@/api/product.js";
import { DS_OUTLINE } from "@/styles/design-tokens.js";

const PAGE_SIZE = 20;

const statusBarHeight = ref(0);
const iconMutedColor = DS_OUTLINE;

const categoryTree = ref([]);
const selectedCategoryId = ref(null);
const selectedSubCategoryId = ref(null);

const products = ref([]);
const page = ref(1);
const total = ref(0);

const categoryLoading = ref(false);
const loading = ref(false);
const loadingMore = ref(false);
const allLoaded = ref(false);

const subCategories = computed(() => {
  const node = categoryTree.value.find(
    (item) => item.id === selectedCategoryId.value
  );
  return node?.children || [];
});

const brandNavTrackStyle = computed(() => {
  const count = subCategories.value.length + 1;
  if (count <= 0) return {};
  try {
    const info = uni.getSystemInfoSync();
    const sidebarPx = (160 / 750) * info.windowWidth;
    const mainWidth = info.windowWidth - sidebarPx;
    const padding = 24;
    const gapPx = (16 / 750) * info.windowWidth;
    const chipPx = 72;
    const trackWidth = padding + count * chipPx + Math.max(0, count - 1) * gapPx;
    if (trackWidth <= mainWidth) {
      return { width: `${mainWidth}px` };
    }
    return { width: `${trackWidth}px` };
  } catch {
    return {};
  }
});

const groupedProducts = computed(() => {
  const map = new Map();
  products.value.forEach((item) => {
    const brand = item.brand_name || "其他";
    if (!map.has(brand)) {
      map.set(brand, []);
    }
    map.get(brand).push(item);
  });
  return Array.from(map.entries()).map(([brand_name, items]) => ({
    brand_name,
    items,
  }));
});

function formatPrice(cents) {
  const yuan = (Number(cents) || 0) / 100;
  const fixed = yuan % 1 === 0 ? yuan.toFixed(0) : yuan.toFixed(2);
  const parts = fixed.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return parts.join(".");
}

function productImage(product) {
  const images = product.main_images;
  if (Array.isArray(images) && images.length > 0) {
    return images[0];
  }
  return "";
}

function productTitle(product) {
  const brand = product.brand_name || "";
  const name = product.product_name || "";
  if (brand && name) {
    return `${brand} ${name}`;
  }
  return brand || name;
}

function initLayout() {
  const info = uni.getSystemInfoSync();
  statusBarHeight.value = info.statusBarHeight || 0;
}

function resolveCategoryId() {
  if (selectedSubCategoryId.value != null) {
    return selectedSubCategoryId.value;
  }
  const children = subCategories.value;
  if (children.length > 0) {
    return undefined;
  }
  return selectedCategoryId.value;
}

function resetSubCategorySelection() {
  const children = subCategories.value;
  selectedSubCategoryId.value = children.length > 0 ? children[0].id : null;
}

async function loadCategories() {
  categoryLoading.value = true;
  try {
    const tree = await fetchCategoryTree();
    categoryTree.value = tree || [];
    if (categoryTree.value.length > 0) {
      selectedCategoryId.value = categoryTree.value[0].id;
      resetSubCategorySelection();
      await resetAndLoadProducts();
    }
  } catch (err) {
    uni.showToast({
      title: err.message || "分类加载失败",
      icon: "none",
    });
  } finally {
    categoryLoading.value = false;
  }
}

async function fetchProductsPage(pageNum, append) {
  const categoryId = resolveCategoryId();
  const params = {
    page: pageNum,
    pageSize: PAGE_SIZE,
  };
  if (categoryId != null) {
    params.category_id = categoryId;
  }

  const data = await fetchProductList(params);
  const list = data.list || [];
  total.value = data.total || 0;
  page.value = data.page || pageNum;

  if (append) {
    products.value = products.value.concat(list);
  } else {
    products.value = list;
  }

  allLoaded.value = products.value.length >= total.value;
}

async function resetAndLoadProducts() {
  page.value = 1;
  total.value = 0;
  products.value = [];
  allLoaded.value = false;
  loading.value = true;
  try {
    await fetchProductsPage(1, false);
  } catch (err) {
    uni.showToast({
      title: err.message || "商品加载失败",
      icon: "none",
    });
  } finally {
    loading.value = false;
  }
}

async function loadMore() {
  if (loading.value || loadingMore.value || allLoaded.value) return;
  loadingMore.value = true;
  try {
    await fetchProductsPage(page.value + 1, true);
  } catch (err) {
    uni.showToast({
      title: err.message || "加载失败",
      icon: "none",
    });
  } finally {
    loadingMore.value = false;
  }
}

function onCategorySelect(item) {
  if (selectedCategoryId.value === item.id) return;
  selectedCategoryId.value = item.id;
  resetSubCategorySelection();
  resetAndLoadProducts();
}

function onSubCategorySelect(subId) {
  if (selectedSubCategoryId.value === subId) return;
  selectedSubCategoryId.value = subId;
  resetAndLoadProducts();
}

function onSearchTap() {
  uni.showToast({ title: "搜索功能开发中", icon: "none" });
}

onLoad(() => {
  initLayout();
  loadCategories();
});
</script>

<style lang="scss" scoped>
@import "@/styles/design-tokens.scss";

.product-list-page {
  height: 100vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background-color: $ds-background;
}

.page-header {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding-left: $ds-container-padding;
  padding-right: $ds-container-padding;
  padding-bottom: 8px;
  background-color: $ds-background;
}

.page-title {
  font-size: $ds-font-nav-title-size;
  font-weight: $ds-font-nav-title-weight;
  line-height: $ds-font-nav-title-line-height;
  color: $ds-on-surface;
}

.search-btn {
  width: 36px;
  height: 36px;
  border-radius: $ds-rounded-full;
  background-color: $ds-surface-container-low;
  display: flex;
  align-items: center;
  justify-content: center;
}

.brand-nav {
  flex-shrink: 0;
  width: 100%;
  height: 48px;
  background-color: $ds-surface-container-low;
}

.brand-nav__track {
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;
  height: 48px;
  min-width: 100%;
  padding: 0 $ds-container-padding;
  box-sizing: border-box;
  gap: 16rpx;
}

.brand-chip {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 32px;
  padding: 0 14px;
  border-radius: $ds-rounded-full;
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.brand-chip--active {
  border-color: $ds-inverse-surface;
  background-color: $ds-inverse-surface;
}

.brand-chip__text {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface;
  transition: color 0.2s ease;
}

.brand-chip__text--active {
  color: $ds-inverse-on-surface;
}

.page-body {
  display: flex;
  flex-direction: row;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.sidebar {
  width: 160rpx;
  flex-shrink: 0;
  height: 100%;
  will-change: transform;
  background-color: $ds-surface-container-lowest;
}

.main-panel {
  flex: 1;
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: $ds-surface-container-low;
}

.sidebar-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 120px;
  padding: 16px 8px;
}

.sidebar-loading__text {
  font-size: $ds-font-label-sm-size;
  color: $ds-on-surface-variant;
}

.sidebar-item {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  min-height: 52px;
  padding: 8px 4px;
  background-color: $ds-surface-container-lowest;
  transition: background-color 0.2s ease;
}

.sidebar-item--active {
  background-color: $ds-surface-container-low;
}

.sidebar-item__indicator {
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 12px;
  width: $ds-category-active-bar-width;
  border-radius: 0 2px 2px 0;
  background-color: $ds-primary;
  opacity: 0;
  transform: scaleY(0.6);
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.sidebar-item__indicator--active {
  opacity: 1;
  transform: scaleY(1);
}

.sidebar-item__text {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-inactive-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface-variant;
  text-align: center;
  transition: color 0.2s ease, font-weight 0.2s ease;
}

.sidebar-item__text--active {
  font-weight: $ds-font-category-active-weight;
  color: $ds-on-surface;
}

.product-scroll {
  flex: 1;
  min-height: 0;
  height: 0;
  background-color: $ds-surface-container-low;
}

.product-groups {
  padding: 0 $ds-container-padding $ds-container-padding;
}

.brand-group {
  margin-bottom: $ds-gutter-y;
  padding: $ds-card-inner-padding;
  border-radius: $ds-rounded-lg;
  background-color: $ds-surface-container-lowest;
}

.brand-group__title {
  display: block;
  margin-bottom: 12px;
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.brand-group__list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.product-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.product-item--hover {
  opacity: 0.92;
}

.product-item__image {
  width: 140rpx;
  height: 140rpx;
  flex-shrink: 0;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container;
}

.product-item__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.product-item__name {
  font-size: $ds-font-product-title-size;
  font-weight: $ds-font-product-title-weight;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
}

.product-item__price-row {
  display: flex;
  flex-direction: row;
  align-items: baseline;
}

.product-item__currency {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-secondary-container;
  margin-right: 2px;
}

.product-item__price {
  font-size: $ds-font-price-lg-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-price-lg-line-height;
  color: $ds-secondary-container;
}

.state-box {
  padding: 48px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.state-text {
  font-size: $ds-font-product-title-size;
  color: $ds-on-surface-variant;
}

.list-footer {
  padding: 12px 0 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.list-footer__text {
  font-size: $ds-font-label-sm-size;
  color: $ds-on-surface-variant;
}
</style>
