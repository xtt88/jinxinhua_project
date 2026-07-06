<template>
  <view class="product-list-page">
    <view class="page-header" :style="{ paddingTop: statusBarHeight + 'px' }">
      <text class="page-title">商城</text>
    </view>

    <view class="page-body">
      <scroll-view
        class="sidebar"
        scroll-y
        :show-scrollbar="false"
      >
        <view v-if="categoryLoading" class="sidebar-loading">
          <text class="sidebar-loading__text">加载中...</text>
        </view>
        <view v-else-if="categoryError" class="sidebar-loading">
          <text class="sidebar-loading__text">{{ categoryError }}</text>
        </view>
        <template v-else>
          <view
            v-for="level1 in categoryTree"
            :key="level1.id"
            class="sidebar-group"
          >
            <view
              class="sidebar-item sidebar-item--level1"
              hover-class="sidebar-item--pressed"
              :class="{ 'sidebar-item--active': level1.id === selectedCategoryId }"
              @tap.stop="onLevel1Select(level1)"
            >
              <view
                class="sidebar-item__indicator"
                :class="{ 'sidebar-item__indicator--active': level1.id === selectedCategoryId }"
              />
              <text
                class="sidebar-item__text sidebar-item__text--level1"
                :class="{ 'sidebar-item__text--active': level1.id === selectedCategoryId }"
              >
                {{ level1.name }}
              </text>
            </view>
            <view
              v-for="child in level1.children"
              v-show="expandedCategoryId === level1.id"
              :key="child.id"
              class="sidebar-item sidebar-item--level2"
              hover-class="sidebar-item--pressed"
              :class="{ 'sidebar-item--active': child.id === selectedCategoryId }"
              @tap.stop="onLevel2Select(child)"
            >
              <view
                class="sidebar-item__indicator"
                :class="{ 'sidebar-item__indicator--active': child.id === selectedCategoryId }"
              />
              <text
                class="sidebar-item__text sidebar-item__text--level2"
                :class="{ 'sidebar-item__text--active': child.id === selectedCategoryId }"
              >
                {{ child.name }}
              </text>
            </view>
          </view>
        </template>
      </scroll-view>

      <view class="main-panel">
        <view class="search-toolbar">
          <view class="search-box">
            <uni-icons
              class="search-box__icon"
              type="search"
              :size="16"
              :color="iconMutedColor"
            />
            <input
              class="search-box__input"
              type="text"
              v-model="searchKeyword"
              placeholder="搜索商品"
              placeholder-class="search-box__placeholder"
              confirm-type="search"
              @input="onSearchInput"
              @confirm="onSearchConfirm"
            />
          </view>
          <view
            class="filter-btn"
            :class="{ 'filter-btn--disabled': !isFilterEnabled }"
            @tap="onFilterTap"
          >
            <uni-icons
              type="settings"
              :size="16"
              :color="isFilterEnabled ? iconMutedColor : iconDisabledColor"
            />
            <text class="filter-btn__text">筛选</text>
          </view>
        </view>

        <view class="main-panel__body">
          <view
            v-if="filterPanelOpen"
            class="filter-overlay"
            @tap="closeFilterPanel"
          />
          <view v-if="filterPanelOpen" class="filter-panel">
            <scroll-view class="filter-panel__scroll" scroll-y :show-scrollbar="false">
              <view class="filter-section">
                <text class="filter-section__title">品牌</text>
                <view class="filter-section__chips">
                  <view
                    v-for="brand in brandOptions"
                    :key="brand"
                    class="filter-chip"
                    :class="{ 'filter-chip--active': isDraftBrandSelected(brand) }"
                    @tap="toggleDraftBrand(brand)"
                  >
                    <text
                      class="filter-chip__text"
                      :class="{ 'filter-chip__text--active': isDraftBrandSelected(brand) }"
                    >
                      {{ brand }}
                    </text>
                  </view>
                </view>
              </view>

              <view
                v-for="spec in specSections"
                :key="spec.key"
                class="filter-section"
              >
                <text class="filter-section__title">{{ spec.key }}</text>
                <view class="filter-section__chips">
                  <view
                    v-for="value in spec.values"
                    :key="value"
                    class="filter-chip"
                    :class="{ 'filter-chip--active': isDraftSpecSelected(spec.key, value) }"
                    @tap="toggleDraftSpec(spec.key, value)"
                  >
                    <text
                      class="filter-chip__text"
                      :class="{ 'filter-chip__text--active': isDraftSpecSelected(spec.key, value) }"
                    >
                      {{ value }}
                    </text>
                  </view>
                </view>
              </view>
            </scroll-view>

            <view class="filter-panel__footer">
              <view class="filter-action filter-action--reset" @tap="resetFilterDraft">
                <text class="filter-action__text filter-action__text--reset">重置</text>
              </view>
              <view class="filter-action filter-action--confirm" @tap="confirmFilter">
                <text class="filter-action__text filter-action__text--confirm">确定</text>
              </view>
            </view>
          </view>

          <scroll-view
            class="product-scroll"
            scroll-y
            :show-scrollbar="false"
            :lower-threshold="80"
            @scrolltolower="loadMore"
          >
            <view v-if="loading && sourceProducts.length === 0" class="state-box">
              <text class="state-text">加载中...</text>
            </view>

            <view v-else-if="loadError" class="state-box">
              <text class="state-text">{{ loadError }}</text>
            </view>

            <view
              v-else-if="!loading && filteredProducts.length === 0"
              class="state-box"
            >
              <text class="state-text">{{ emptyText }}</text>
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
                    @tap="onProductTap(product)"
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

            <view v-if="filteredProducts.length > 0" class="list-footer">
              <text v-if="loadingMore" class="list-footer__text">加载中...</text>
              <text v-else-if="allLoaded" class="list-footer__text">已加载全部</text>
            </view>
          </scroll-view>
        </view>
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
const iconDisabledColor = DS_OUTLINE;

const categoryTree = ref([]);
const expandedCategoryId = ref(null);
const selectedCategoryId = ref(null);
const searchKeyword = ref("");

const sourceProducts = ref([]);
const page = ref(1);
const total = ref(0);

const categoryLoading = ref(false);
const categoryError = ref("");
const loading = ref(false);
const loadingMore = ref(false);
const loadError = ref("");
const allLoaded = ref(false);
const filterPanelOpen = ref(false);

const appliedFilters = ref(createEmptyFilters());
const filterDraft = ref(createEmptyFilters());

let searchDebounceTimer = null;

const selectedCategory = computed(() => {
  const id = selectedCategoryId.value;
  if (id == null) return null;

  for (const level1 of categoryTree.value) {
    if (level1.id === id) {
      return level1;
    }
    for (const level2 of level1.children || []) {
      if (level2.id === id) {
        return level2;
      }
    }
  }
  return null;
});

const isFilterEnabled = computed(() => selectedCategory.value?.level === 2);

const brandOptions = computed(() => {
  const set = new Set();
  sourceProducts.value.forEach((item) => {
    if (item.brand_name) {
      set.add(item.brand_name);
    }
  });
  return Array.from(set);
});

const specSections = computed(() => {
  const schema = selectedCategory.value?.attribute_schema;
  return Array.isArray(schema) ? schema : [];
});

const hasActiveFilters = computed(() => {
  if (appliedFilters.value.brands.length > 0) {
    return true;
  }
  return Object.values(appliedFilters.value.specs).some(
    (values) => values.length > 0
  );
});

const filteredProducts = computed(() => {
  return applyClientFilters(sourceProducts.value, appliedFilters.value);
});

const groupedProducts = computed(() => {
  const map = new Map();
  filteredProducts.value.forEach((item) => {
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

const emptyText = computed(() => {
  if (searchKeyword.value.trim()) {
    return "未找到相关商品";
  }
  if (hasActiveFilters.value) {
    return "暂无符合筛选条件的商品";
  }
  return "该分类暂无商品";
});

function createEmptyFilters() {
  return {
    brands: [],
    specs: {},
  };
}

function cloneFilters(filters) {
  const specs = {};
  Object.keys(filters.specs || {}).forEach((key) => {
    specs[key] = [...(filters.specs[key] || [])];
  });
  return {
    brands: [...(filters.brands || [])],
    specs,
  };
}

function applyClientFilters(list, filters) {
  return list.filter((product) => {
    if (filters.brands.length > 0 && !filters.brands.includes(product.brand_name)) {
      return false;
    }

    const attrs = product.attributes || {};
    for (const [key, values] of Object.entries(filters.specs)) {
      if (values.length > 0 && !values.includes(attrs[key])) {
        return false;
      }
    }

    return true;
  });
}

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

function onProductTap(product) {
  uni.navigateTo({
    url: `/pages/product/detail/index?product_id=${product.id}`,
  });
}

function initLayout() {
  const info = uni.getSystemInfoSync();
  statusBarHeight.value = info.statusBarHeight || 0;
}

function clearFilters() {
  appliedFilters.value = createEmptyFilters();
  filterDraft.value = createEmptyFilters();
  filterPanelOpen.value = false;
}

async function loadCategories() {
  categoryLoading.value = true;
  categoryError.value = "";
  try {
    const tree = await fetchCategoryTree();
    categoryTree.value = tree || [];
    if (categoryTree.value.length > 0) {
      const first = categoryTree.value[0];
      expandedCategoryId.value = first.id;
      // 商品挂在二级分类下，默认选中第一个二级分类以正确请求列表
      const firstChild = first.children?.[0];
      selectedCategoryId.value = firstChild?.id ?? first.id;
      await resetAndLoadProducts();
    }
  } catch (err) {
    categoryError.value = err.message || "分类加载失败";
    uni.showToast({
      title: categoryError.value,
      icon: "none",
    });
  } finally {
    categoryLoading.value = false;
  }
}

async function fetchProductsPage(pageNum, append) {
  const params = {
    page: pageNum,
    pageSize: PAGE_SIZE,
  };

  if (selectedCategoryId.value != null) {
    params.category_id = selectedCategoryId.value;
  }

  const keyword = searchKeyword.value.trim();
  if (keyword) {
    params.keyword = keyword;
  }

  const data = await fetchProductList(params);
  const list = Array.isArray(data?.list) ? data.list : [];
  total.value = Number(data?.total) || 0;
  page.value = Number(data?.page) || pageNum;

  if (append) {
    sourceProducts.value = sourceProducts.value.concat(list);
  } else {
    sourceProducts.value = list;
  }

  allLoaded.value = sourceProducts.value.length >= total.value;
}

async function resetAndLoadProducts() {
  page.value = 1;
  total.value = 0;
  sourceProducts.value = [];
  allLoaded.value = false;
  loadError.value = "";
  loading.value = true;
  try {
    await fetchProductsPage(1, false);
  } catch (err) {
    loadError.value = err.message || "商品加载失败";
    uni.showToast({
      title: loadError.value,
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

function onLevel1Select(item) {
  searchKeyword.value = "";
  clearFilters();
  expandedCategoryId.value = item.id;

  const needReload = selectedCategoryId.value !== item.id;
  selectedCategoryId.value = item.id;
  if (needReload) {
    resetAndLoadProducts();
  }
}

function onLevel2Select(item) {
  if (selectedCategoryId.value === item.id) return;
  selectedCategoryId.value = item.id;
  searchKeyword.value = "";
  clearFilters();
  resetAndLoadProducts();
}

function onSearchInput(e) {
  const value = e.detail?.value ?? "";
  searchKeyword.value = value;
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
  }
  clearFilters();
  if (!value.trim()) {
    resetAndLoadProducts();
    return;
  }
  searchDebounceTimer = setTimeout(() => {
    resetAndLoadProducts();
  }, 400);
}

function onSearchConfirm() {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
  }
  clearFilters();
  resetAndLoadProducts();
}

function onFilterTap() {
  if (!isFilterEnabled.value) return;
  filterDraft.value = cloneFilters(appliedFilters.value);
  filterPanelOpen.value = true;
}

function closeFilterPanel() {
  filterPanelOpen.value = false;
}

function isDraftBrandSelected(brand) {
  return filterDraft.value.brands.includes(brand);
}

function toggleDraftBrand(brand) {
  const brands = [...filterDraft.value.brands];
  const index = brands.indexOf(brand);
  if (index >= 0) {
    brands.splice(index, 1);
  } else {
    brands.push(brand);
  }
  filterDraft.value = {
    ...filterDraft.value,
    brands,
  };
}

function isDraftSpecSelected(key, value) {
  return (filterDraft.value.specs[key] || []).includes(value);
}

function toggleDraftSpec(key, value) {
  const specs = { ...filterDraft.value.specs };
  const current = [...(specs[key] || [])];
  const index = current.indexOf(value);
  if (index >= 0) {
    current.splice(index, 1);
  } else {
    current.push(value);
  }
  specs[key] = current;
  filterDraft.value = {
    ...filterDraft.value,
    specs,
  };
}

function resetFilterDraft() {
  filterDraft.value = createEmptyFilters();
}

function confirmFilter() {
  appliedFilters.value = cloneFilters(filterDraft.value);
  filterPanelOpen.value = false;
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
  justify-content: center;
  min-height: 44px;
  padding-left: $ds-container-padding;
  padding-right: $ds-container-padding;
  padding-bottom: 8px;
  background-color: $ds-background;
}

.page-title {
  width: 100%;
  font-size: $ds-font-nav-title-size;
  font-weight: $ds-font-nav-title-weight;
  line-height: $ds-font-nav-title-line-height;
  color: $ds-on-surface;
  text-align: center;
}

.search-toolbar {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 48px;
  padding: 0 $ds-container-padding;
  gap: 16rpx;
  background-color: $ds-surface-container-low;
}

.search-box {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 36px;
  padding: 0 12px;
  border-radius: $ds-rounded-full;
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
}

.search-box__icon {
  flex-shrink: 0;
  margin-right: 8px;
}

.search-box__input {
  flex: 1;
  min-width: 0;
  height: 36px;
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
}

.search-box__placeholder {
  color: $ds-on-surface-variant;
}

.filter-btn {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 4px;
  padding: 0 4px;
}

.filter-btn--disabled {
  opacity: 0.4;
}

.filter-btn__text {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface;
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

.main-panel__body {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.filter-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
}

.filter-panel {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  max-height: 70%;
  display: flex;
  flex-direction: column;
  background-color: $ds-surface-container-lowest;
  box-shadow: $ds-shadow-sm;
}

.filter-panel__scroll {
  flex: 1;
  min-height: 0;
  max-height: 360px;
}

.filter-section {
  padding: $ds-container-padding $ds-container-padding 0;
}

.filter-section__title {
  display: block;
  margin-bottom: 10px;
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.filter-section__chips {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-bottom: $ds-gutter-y;
}

.filter-chip {
  padding: 6px 14px;
  border-radius: $ds-rounded-full;
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
}

.filter-chip--active {
  border-color: $ds-primary;
  background-color: $ds-primary;
}

.filter-chip__text {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface;
}

.filter-chip__text--active {
  color: $ds-on-primary;
}

.filter-panel__footer {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  gap: 12px;
  padding: $ds-container-padding;
  border-top: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
}

.filter-action {
  flex: 1;
  height: 40px;
  border-radius: $ds-rounded-default;
  display: flex;
  align-items: center;
  justify-content: center;
}

.filter-action--reset {
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
}

.filter-action--confirm {
  background-color: $ds-primary;
}

.filter-action__text {
  font-size: $ds-font-product-title-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-product-title-line-height;
}

.filter-action__text--reset {
  color: $ds-on-surface;
}

.filter-action__text--confirm {
  color: $ds-on-primary;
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

.sidebar-item--level2 {
  padding-left: 24rpx;
}

.sidebar-item--active {
  background-color: $ds-surface-container-low;
}

.sidebar-item--pressed {
  background-color: $ds-surface-container;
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
  text-align: center;
  transition: color 0.2s ease, font-weight 0.2s ease;
}

.sidebar-item__text--level1 {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface-variant;
}

.sidebar-item__text--level2 {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-category-inactive-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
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
