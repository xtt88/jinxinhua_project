<template>
  <view class="confirm-page">
    <view class="confirm-header" :style="headerStyle">
      <view class="confirm-header__body">
        <view class="confirm-header__side">
          <view class="confirm-header__btn" @tap="onBack">
            <uni-icons type="back" :size="20" :color="iconColor" />
          </view>
        </view>
        <text class="confirm-header__title">确认订单</text>
        <view
          class="confirm-header__side confirm-header__side--right"
          :style="{ width: headerSideWidth + 'px' }"
        >
          <view class="confirm-header__btn" @tap="onMoreTap">
            <uni-icons type="more-filled" :size="20" :color="iconColor" />
          </view>
        </view>
      </view>
    </view>

    <view v-if="pageLoading" class="confirm-loading">
      <text class="confirm-loading__text">加载中...</text>
    </view>

    <template v-else-if="preview">
      <scroll-view
        class="confirm-scroll"
        scroll-y
        :enhanced="true"
        :show-scrollbar="false"
        :style="scrollStyle"
      >
        <view
          class="confirm-address card"
          :class="{ 'confirm-address--empty': !preview.address }"
          @tap="onAddressTap"
        >
          <view class="confirm-address__icon-wrap">
            <uni-icons type="location-filled" :size="18" :color="primaryColor" />
          </view>
          <view v-if="preview.address" class="confirm-address__content">
            <view class="confirm-address__row">
              <text class="confirm-address__name">{{ preview.address.name }}</text>
              <text class="confirm-address__phone">
                {{ maskPhone(preview.address.phone) }}
              </text>
            </view>
            <text class="confirm-address__detail">
              {{ buildFullAddress(preview.address) }}
            </text>
          </view>
          <view v-else class="confirm-address__content">
            <text class="confirm-address__empty-text">请添加收货地址</text>
          </view>
          <uni-icons type="right" :size="14" :color="mutedIconColor" />
        </view>

        <view class="confirm-order card">
          <view class="confirm-shop" @tap="onShopTap">
            <uni-icons type="shop" :size="14" :color="iconColor" />
            <text class="confirm-shop__name">{{ preview.shop.name }}</text>
            <uni-icons type="right" :size="12" :color="mutedIconColor" />
          </view>

          <view
            v-for="item in preview.items"
            :key="`${item.cart_id || item.product_id}-${item.sku_id || 0}`"
            class="confirm-product"
            @tap="onProductTap(item)"
          >
            <image
              class="confirm-product__thumb"
              :src="item.cover_img || defaultPlaceholder"
              mode="aspectFill"
              lazy-load
            />
            <view class="confirm-product__info">
              <text class="confirm-product__title">{{ item.title }}</text>
              <text v-if="item.sku_label" class="confirm-product__sku">
                {{ item.sku_label }}
              </text>
              <view class="confirm-product__price-row">
                <view class="confirm-product__price-group">
                  <text class="confirm-product__currency">¥</text>
                  <text class="confirm-product__pay-price">
                    {{ formatPrice(item.pay_unit_price) }}
                  </text>
                  <text
                    v-if="item.original_unit_price > item.pay_unit_price"
                    class="confirm-product__origin-price"
                  >
                    ¥{{ formatPrice(item.original_unit_price) }}
                  </text>
                </view>
                <text class="confirm-product__qty">×{{ item.quantity }}</text>
              </view>
            </view>
          </view>

          <view class="confirm-row">
            <text class="confirm-row__label">配送</text>
            <view class="confirm-row__value-col">
              <text class="confirm-row__value">{{ preview.delivery.type }}</text>
              <text class="confirm-row__eta">{{ preview.delivery.eta_text }}</text>
            </view>
          </view>

          <view class="confirm-row confirm-row--clickable" @tap="onRemarkTap">
            <text class="confirm-row__label">备注</text>
            <text class="confirm-row__remark">
              {{ remarkText || "无备注" }}
            </text>
          </view>
        </view>

        <view class="confirm-price card">
          <text class="confirm-price__title">价格明细</text>

          <view class="confirm-price__row">
            <text class="confirm-price__label">商品总价</text>
            <text class="confirm-price__value">
              ¥{{ formatPrice(preview.price.total_amount) }}
            </text>
          </view>
          <view class="confirm-price__row">
            <text class="confirm-price__label">运费</text>
            <text class="confirm-price__value">
              ¥{{ formatPrice(preview.price.freight) }}
            </text>
          </view>
          <view class="confirm-price__row">
            <text class="confirm-price__label">优惠</text>
            <text class="confirm-price__discount">
              -¥{{ formatPrice(preview.price.discount) }}
            </text>
          </view>

          <view class="confirm-price__divider" />

          <view class="confirm-price__row confirm-price__row--total">
            <text class="confirm-price__total-label">合计</text>
            <text class="confirm-price__total-value">
              ¥{{ formatPrice(preview.price.pay_amount) }}
            </text>
          </view>
        </view>

        <view class="confirm-scroll-spacer" />
      </scroll-view>

      <view class="confirm-footer" :style="footerStyle">
        <view class="confirm-footer__summary">
          <text class="confirm-footer__count">
            共{{ preview.total_quantity }}件商品
          </text>
          <view class="confirm-footer__total">
            <text class="confirm-footer__total-label">合计: </text>
            <text class="confirm-footer__total-currency">¥</text>
            <text class="confirm-footer__total-price">
              {{ formatPrice(preview.price.pay_amount) }}
            </text>
          </view>
        </view>
        <view
          class="confirm-footer__pay-btn"
          :class="{ 'confirm-footer__pay-btn--disabled': payDisabled }"
          @tap="onPayTap"
        >
          <text class="confirm-footer__pay-btn-text">
            立即支付{{ formatPrice(preview.price.pay_amount) }}
          </text>
        </view>
      </view>
    </template>

    <view
      v-if="addressPickerVisible"
      class="confirm-mask"
      @tap="closeAddressPicker"
      @touchmove.stop.prevent
    >
      <view class="confirm-sheet" @tap.stop>
        <view class="confirm-sheet__header">
          <text class="confirm-sheet__title">选择收货地址</text>
          <view class="confirm-sheet__close" @tap="closeAddressPicker">
            <uni-icons type="closeempty" :size="18" :color="mutedIconColor" />
          </view>
        </view>
        <scroll-view class="confirm-sheet__body" scroll-y :show-scrollbar="false">
          <view
            v-for="address in addressList"
            :key="address.id"
            class="confirm-address-item"
            :class="{
              'confirm-address-item--active':
                preview?.address?.id === address.id,
            }"
            @tap="onAddressSelect(address)"
          >
            <view class="confirm-address-item__row">
              <text class="confirm-address-item__name">{{ address.name }}</text>
              <text class="confirm-address-item__phone">
                {{ maskPhone(address.phone) }}
              </text>
            </view>
            <text class="confirm-address-item__detail">
              {{ buildFullAddress(address) }}
            </text>
          </view>
          <view v-if="addressList.length === 0" class="confirm-sheet__empty">
            <text class="confirm-sheet__empty-text">暂无收货地址，请先新增</text>
          </view>
        </scroll-view>
        <view class="confirm-sheet__footer">
          <view class="confirm-sheet__action" @tap="onAddAddressTap">
            <text class="confirm-sheet__action-text">新增收货地址</text>
          </view>
        </view>
      </view>
    </view>

    <view
      v-if="remarkVisible"
      class="confirm-mask"
      @tap="closeRemarkPanel"
      @touchmove.stop.prevent
    >
      <view class="confirm-sheet confirm-sheet--remark" @tap.stop>
        <view class="confirm-sheet__header">
          <text class="confirm-sheet__title">订单备注</text>
          <view class="confirm-sheet__close" @tap="closeRemarkPanel">
            <uni-icons type="closeempty" :size="18" :color="mutedIconColor" />
          </view>
        </view>
        <view class="confirm-remark-body">
          <textarea
            class="confirm-remark-body__input"
            v-model="remarkDraft"
            placeholder="选填，请先和商家协商一致"
            placeholder-class="confirm-remark-body__placeholder"
            maxlength="200"
            :focus="remarkInputFocus"
          />
          <text class="confirm-remark-body__count">{{ remarkDraft.length }}/200</text>
        </view>
        <view class="confirm-sheet__footer">
          <view class="confirm-sheet__action" @tap="onRemarkSave">
            <text class="confirm-sheet__action-text">保存备注</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import UniIcons from "@/uni_modules/uni-icons/components/uni-icons/uni-icons.vue";
import {
  buildFullAddress,
  buildOrderPreviewFromCartItems,
  createOrder,
  fetchAddressList,
  fetchOrderPreview,
  maskPhone,
  ORDER_ADDRESS_SELECT_KEY,
  payOrder,
} from "@/api/order.js";
import { readCheckoutItems, clearCheckoutItems } from "@/api/cart.js";
import {
  DS_ON_SURFACE,
  DS_OUTLINE,
  DS_PRIMARY,
  DS_TABBAR_HEIGHT,
} from "@/styles/design-tokens.js";

const DEFAULT_PLACEHOLDER = "/static/shuijiao.jpg";
const ACTION_DEBOUNCE_MS = 300;
const NAV_BAR_EXTRA_BOTTOM = 8;
const CONFIRM_FOOTER_HEIGHT = 56;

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

const pageLoading = ref(false);
const payLoading = ref(false);
const preview = ref(null);
const addressList = ref([]);
const addressPickerVisible = ref(false);
const remarkVisible = ref(false);
const remarkDraft = ref("");
const remarkText = ref("");
const remarkInputFocus = ref(false);

const routeParams = ref({
  mode: "buy",
  product_id: null,
  sku_id: null,
  quantity: 1,
  address_id: null,
});

let actionDebounceTimer = null;

const headerTotalHeight = computed(
  () => statusBarHeight.value + navBarHeight.value + NAV_BAR_EXTRA_BOTTOM
);

const footerTotalHeight = computed(
  () => CONFIRM_FOOTER_HEIGHT + safeAreaBottom.value + DS_TABBAR_HEIGHT
);

const headerStyle = computed(() => ({
  paddingTop: `${statusBarHeight.value}px`,
  height: `${headerTotalHeight.value}px`,
}));

const scrollStyle = computed(() => ({
  paddingTop: `${headerTotalHeight.value}px`,
  paddingBottom: `${footerTotalHeight.value}px`,
}));

const footerStyle = computed(() => ({
  paddingBottom: `${safeAreaBottom.value + DS_TABBAR_HEIGHT}px`,
  height: `${CONFIRM_FOOTER_HEIGHT + safeAreaBottom.value + DS_TABBAR_HEIGHT}px`,
}));

const payDisabled = computed(() => payLoading.value || !preview.value?.address);

const defaultPlaceholder = DEFAULT_PLACEHOLDER;

function formatPrice(cents) {
  const yuan = (Number(cents) || 0) / 100;
  return yuan.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function runDebounced(fn) {
  if (actionDebounceTimer) return;
  actionDebounceTimer = setTimeout(() => {
    actionDebounceTimer = null;
  }, ACTION_DEBOUNCE_MS);
  fn();
}

function initLayout() {
  const metrics = readLayoutMetrics();
  statusBarHeight.value = metrics.statusBarHeight;
  navBarHeight.value = metrics.navBarHeight;
  headerSideWidth.value = metrics.headerSideWidth;
  safeAreaBottom.value = metrics.safeAreaBottom;
}

async function loadAddressList() {
  try {
    addressList.value = await fetchAddressList();
  } catch {
    addressList.value = [];
  }
}

async function loadPreview(options = {}) {
  const { silent = false } = options;
  if (!silent) {
    pageLoading.value = true;
  }

  try {
    let data;

    if (routeParams.value.mode === "cart") {
      const cartItems = readCheckoutItems();
      if (!cartItems?.length) {
        throw new Error("结算商品已失效，请返回购物车重试");
      }
      data = buildOrderPreviewFromCartItems(
        cartItems,
        routeParams.value.address_id
      );
    } else {
      data = await fetchOrderPreview({
        product_id: routeParams.value.product_id,
        sku_id: routeParams.value.sku_id,
        num: routeParams.value.quantity,
        address_id: routeParams.value.address_id,
      });
    }

    preview.value = data;
    routeParams.value.address_id = data.address?.id ?? null;

    if (!data.address) {
      addressPickerVisible.value = true;
    }
  } catch (err) {
    preview.value = null;
    uni.showToast({
      title: err.message || "订单加载失败",
      icon: "none",
    });
  } finally {
    pageLoading.value = false;
  }
}

function onBack() {
  runDebounced(() => {
    uni.navigateBack();
  });
}

function onMoreTap() {
  runDebounced(() => {
    uni.showActionSheet({
      itemList: ["联系客服", "订单帮助"],
      success(res) {
        if (res.tapIndex === 0) {
          uni.showToast({ title: "客服功能开发中", icon: "none" });
        } else if (res.tapIndex === 1) {
          uni.showToast({ title: "如有疑问请联系客服", icon: "none" });
        }
      },
    });
  });
}

function openAddressPicker() {
  addressPickerVisible.value = true;
}

function closeAddressPicker() {
  addressPickerVisible.value = false;
}

function onAddressTap() {
  runDebounced(() => {
    uni.navigateTo({
      url: `/pages/user/addresses?selected_id=${routeParams.value.address_id || ""}`,
      events: {
        onAddressSelected(data) {
          if (data?.id) {
            routeParams.value.address_id = Number(data.id);
            loadPreview({ silent: true });
          }
        },
      },
      fail() {
        openAddressPicker();
      },
    });
  });
}

function onAddressSelect(address) {
  routeParams.value.address_id = address.id;
  closeAddressPicker();
  loadPreview({ silent: true });
}

function onAddAddressTap() {
  uni.showToast({ title: "新增地址功能开发中", icon: "none" });
}

function onShopTap() {
  runDebounced(() => {
    const shopId = preview.value?.shop?.id;
    if (!shopId) return;
    uni.navigateTo({
      url: `/pages/shop/index?id=${shopId}`,
      fail() {
        uni.showToast({ title: "店铺页面开发中", icon: "none" });
      },
    });
  });
}

function onProductTap(item) {
  runDebounced(() => {
    if (!item?.product_id) return;
    uni.navigateTo({
      url: `/pages/product/detail/index?product_id=${item.product_id}`,
    });
  });
}

function onRemarkTap() {
  runDebounced(() => {
    remarkDraft.value = remarkText.value;
    remarkVisible.value = true;
    remarkInputFocus.value = true;
  });
}

function closeRemarkPanel() {
  remarkVisible.value = false;
  remarkInputFocus.value = false;
}

function onRemarkSave() {
  remarkText.value = remarkDraft.value.trim();
  closeRemarkPanel();
}

async function onPayTap() {
  if (payDisabled.value || actionDebounceTimer) return;

  actionDebounceTimer = setTimeout(() => {
    actionDebounceTimer = null;
  }, ACTION_DEBOUNCE_MS);

  if (!preview.value?.address) {
    openAddressPicker();
    return;
  }

  payLoading.value = true;
  try {
    const items = preview.value.items.map((row) => ({
      product_id: row.product_id,
      sku_id: row.sku_id,
      quantity: row.quantity,
    }));

    // 测试阶段：不走微信支付，创建订单后直接模拟支付成功
    const order = await createOrder({
      address_id: preview.value.address.id,
      address_snap: preview.value.address,
      remark: remarkText.value || undefined,
      items,
    });

    const payResult = await payOrder(order.id, order.order_no);

    if (routeParams.value.mode === "cart") {
      clearCheckoutItems();
    }

    const orderId = payResult.order_id || order.id;
    uni.navigateTo({
      url: `/pages/order/result/index?order_id=${orderId}&status=success`,
      fail() {
        uni.redirectTo({
          url: `/pages/order/index?pay_success=1&order_id=${orderId}`,
        });
      },
    });
  } catch (err) {
    uni.showToast({
      title: err.message || "下单失败",
      icon: "none",
    });
  } finally {
    payLoading.value = false;
  }
}

onLoad((options) => {
  initLayout();

  const fromCart = options?.from === "cart";
  const productId = Number(options?.product_id || options?.id);
  const skuId = options?.sku_id ? Number(options.sku_id) : null;
  const quantity = Math.max(1, Number(options?.num ?? options?.quantity) || 1);
  const addressId = options?.address_id ? Number(options.address_id) : null;

  if (fromCart) {
    routeParams.value = {
      mode: "cart",
      product_id: null,
      sku_id: null,
      quantity: 1,
      address_id: addressId,
    };
  } else if (productId) {
    routeParams.value = {
      mode: "buy",
      product_id: productId,
      sku_id: skuId,
      quantity,
      address_id: addressId,
    };
  } else {
    uni.showToast({ title: "缺少结算参数", icon: "none" });
    setTimeout(() => uni.navigateBack(), 1500);
    return;
  }

  loadAddressList().then(() => loadPreview());
});

onShow(() => {
  try {
    const storedId = uni.getStorageSync(ORDER_ADDRESS_SELECT_KEY);
    if (storedId) {
      uni.removeStorageSync(ORDER_ADDRESS_SELECT_KEY);
      const nextId = Number(storedId);
      if (nextId && nextId !== routeParams.value.address_id) {
        routeParams.value.address_id = nextId;
        if (preview.value) {
          loadPreview({ silent: true });
        }
      }
    }
  } catch {
    /* ignore */
  }
});
</script>

<style lang="scss" scoped>
@use "sass:color";
@import "@/styles/design-tokens.scss";

.confirm-page {
  min-height: 100vh;
  background-color: $ds-background;
}

.confirm-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  background-color: $ds-surface-container-lowest;
  box-sizing: border-box;
}

.confirm-header__body {
  height: 100%;
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 0 $ds-container-padding;
  box-sizing: border-box;
}

.confirm-header__side {
  width: 44px;
  display: flex;
  align-items: center;
}

.confirm-header__side--right {
  justify-content: flex-end;
}

.confirm-header__btn {
  width: $ds-detail-nav-btn-size;
  height: $ds-detail-nav-btn-size;
  display: flex;
  align-items: center;
  justify-content: center;
}

.confirm-header__title {
  flex: 1;
  text-align: center;
  font-size: $ds-font-nav-title-size;
  font-weight: $ds-font-nav-title-weight;
  line-height: $ds-font-nav-title-line-height;
  color: $ds-on-surface;
}

.confirm-loading {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: $ds-background;
}

.confirm-loading__text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface-variant;
}

.confirm-scroll {
  height: 100vh;
  box-sizing: border-box;
}

.card {
  margin: $ds-gutter-x $ds-container-padding 0;
  padding: $ds-card-inner-padding;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container-lowest;
  box-shadow: $ds-shadow-sm;
}

.confirm-address {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.confirm-address--empty {
  border: 1px dashed $ds-outline-variant;
}

.confirm-address__icon-wrap {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  margin-right: $ds-gutter-x;
  border-radius: $ds-rounded-full;
  background-color: color.change($ds-primary, $alpha: 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
}

.confirm-address__content {
  flex: 1;
  min-width: 0;
  margin-right: $ds-gutter-x;
}

.confirm-address__row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: $ds-gutter-x;
}

.confirm-address__name {
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.confirm-address__phone {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface-variant;
}

.confirm-address__detail {
  display: block;
  margin-top: 4px;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.confirm-address__empty-text {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-outline;
}

.confirm-shop {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  margin-bottom: $ds-gutter-y;
}

.confirm-shop__name {
  flex: 1;
  min-width: 0;
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.confirm-product {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-bottom: $ds-gutter-y;
}

.confirm-product__thumb {
  flex-shrink: 0;
  width: $ds-product-image-size;
  height: $ds-product-image-size;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container;
}

.confirm-product__info {
  flex: 1;
  min-width: 0;
  margin-left: $ds-gutter-x;
}

.confirm-product__title {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
}

.confirm-product__sku {
  display: inline-block;
  margin-top: 6px;
  padding: 2px 8px;
  border-radius: $ds-rounded-full;
  background-color: $ds-surface-container-low;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.confirm-product__price-row {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  justify-content: space-between;
  margin-top: $ds-gutter-x;
}

.confirm-product__price-group {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  gap: 4px;
}

.confirm-product__currency {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-price-lg-weight;
  color: $ds-secondary-container;
}

.confirm-product__pay-price {
  font-size: $ds-font-price-lg-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-price-lg-line-height;
  color: $ds-secondary-container;
}

.confirm-product__origin-price {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
  text-decoration: line-through;
}

.confirm-product__qty {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.confirm-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  justify-content: space-between;
  padding-top: $ds-gutter-y;
  border-top: 1px solid $ds-surface-container;
}

.confirm-row--clickable:active {
  opacity: 0.85;
}

.confirm-row__label {
  flex-shrink: 0;
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.confirm-row__value-col {
  flex: 1;
  min-width: 0;
  margin-left: $ds-gutter-y;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.confirm-row__value {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.confirm-row__eta {
  margin-top: 4px;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-secondary-container;
}

.confirm-row__remark {
  flex: 1;
  min-width: 0;
  margin-left: $ds-gutter-y;
  text-align: right;
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-outline;
}

.confirm-price__title {
  display: block;
  margin-bottom: $ds-gutter-y;
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.confirm-price__row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-bottom: $ds-gutter-x;
}

.confirm-price__label,
.confirm-price__value {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface-variant;
}

.confirm-price__discount {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-secondary-container;
}

.confirm-price__divider {
  height: 1px;
  margin: $ds-gutter-x 0 $ds-gutter-y;
  background-color: $ds-surface-container;
}

.confirm-price__row--total {
  margin-bottom: 0;
}

.confirm-price__total-label {
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.confirm-price__total-value {
  font-size: $ds-font-price-lg-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-price-lg-line-height;
  color: $ds-secondary-container;
}

.confirm-scroll-spacer {
  height: $ds-gutter-y;
}

.confirm-footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 0 $ds-container-padding;
  box-sizing: border-box;
  background-color: $ds-surface-container-lowest;
  border-top: 1px solid $ds-surface-container;
  box-shadow: $ds-shadow-sm;
}

.confirm-footer__summary {
  flex: 1;
  min-width: 0;
  margin-right: $ds-gutter-x;
}

.confirm-footer__count {
  display: block;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
}

.confirm-footer__total {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  margin-top: 2px;
}

.confirm-footer__total-label {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.confirm-footer__total-currency,
.confirm-footer__total-price {
  font-size: $ds-font-price-lg-size;
  font-weight: $ds-font-price-lg-weight;
  line-height: $ds-font-price-lg-line-height;
  color: $ds-secondary-container;
}

.confirm-footer__pay-btn {
  flex-shrink: 0;
  min-width: 140px;
  height: $ds-detail-action-btn-height;
  padding: 0 $ds-card-inner-padding;
  border-radius: $ds-rounded-full;
  background-color: $ds-secondary-container;
  display: flex;
  align-items: center;
  justify-content: center;
}

.confirm-footer__pay-btn--disabled {
  background-color: $ds-surface-container-high;
}

.confirm-footer__pay-btn-text {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-primary;
}

.confirm-footer__pay-btn--disabled .confirm-footer__pay-btn-text {
  color: $ds-outline;
}

.confirm-mask {
  position: fixed;
  inset: 0;
  z-index: 40;
  background-color: rgba(27, 28, 28, 0.45);
  display: flex;
  align-items: flex-end;
}

.confirm-sheet {
  width: 100%;
  max-height: 70vh;
  border-radius: $ds-rounded-lg $ds-rounded-lg 0 0;
  background-color: $ds-surface-container-lowest;
  display: flex;
  flex-direction: column;
}

.confirm-sheet--remark {
  max-height: 50vh;
}

.confirm-sheet__header {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: $ds-card-inner-padding;
  border-bottom: 1px solid $ds-surface-container;
}

.confirm-sheet__title {
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.confirm-sheet__close {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.confirm-sheet__body {
  flex: 1;
  min-height: 0;
  max-height: 45vh;
  padding: $ds-container-padding;
  box-sizing: border-box;
}

.confirm-sheet__empty {
  padding: $ds-gutter-y 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.confirm-sheet__empty-text {
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-outline;
}

.confirm-address-item {
  padding: $ds-card-inner-padding;
  margin-bottom: $ds-gutter-x;
  border-radius: $ds-rounded-default;
  border: 1px solid $ds-outline-variant;
  background-color: $ds-surface-container-lowest;
}

.confirm-address-item--active {
  border-color: $ds-primary;
  background-color: color.change($ds-primary, $alpha: 0.06);
}

.confirm-address-item__row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: $ds-gutter-x;
}

.confirm-address-item__name {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
}

.confirm-address-item__phone {
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.confirm-address-item__detail {
  display: block;
  margin-top: 6px;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
}

.confirm-sheet__footer {
  padding: $ds-container-padding;
  padding-bottom: calc(#{$ds-container-padding} + env(safe-area-inset-bottom));
  border-top: 1px solid $ds-surface-container;
}

.confirm-sheet__action {
  height: $ds-footer-bar-height;
  border-radius: $ds-rounded-default;
  background-color: $ds-secondary-container;
  display: flex;
  align-items: center;
  justify-content: center;
}

.confirm-sheet__action-text {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-category-line-height;
  color: $ds-on-primary;
}

.confirm-remark-body {
  padding: $ds-card-inner-padding;
}

.confirm-remark-body__input {
  width: 100%;
  min-height: 120px;
  padding: $ds-gutter-x;
  border-radius: $ds-rounded-default;
  background-color: $ds-surface-container-low;
  font-size: $ds-font-category-size;
  line-height: $ds-font-category-line-height;
  color: $ds-on-surface;
  box-sizing: border-box;
}

.confirm-remark-body__placeholder {
  color: $ds-outline;
}

.confirm-remark-body__count {
  display: block;
  margin-top: 6px;
  text-align: right;
  font-size: $ds-font-label-sm-size;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
}
</style>
