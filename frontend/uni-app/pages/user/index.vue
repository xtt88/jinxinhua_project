<template>
  <view class="mine-page">
    <view class="mine-header" :style="headerStyle" @tap="onProfileTap">
      <view class="mine-header__body">
        <view class="mine-header__avatar">
          <uni-icons
            type="person-filled"
            :size="36"
            :color="avatarIconColor"
          />
        </view>
        <view class="mine-header__info">
          <text class="mine-header__name">{{ displayName }}</text>
          <text v-if="displayPhone" class="mine-header__phone">{{ displayPhone }}</text>
        </view>
        <uni-icons
          v-if="isLoggedIn"
          type="right"
          :size="14"
          :color="chevronColor"
        />
      </view>
    </view>

    <view class="mine-menu">
      <view
        v-for="(item, index) in menuItems"
        :key="item.key"
        class="mine-menu__item"
        :class="{ 'mine-menu__item--last': index === menuItems.length - 1 }"
        @tap="onMenuTap(item)"
      >
        <view class="mine-menu__left">
          <uni-icons
            :type="item.icon"
            :size="20"
            :color="menuIconColor"
          />
          <text class="mine-menu__label">{{ item.label }}</text>
        </view>
        <uni-icons type="right" :size="14" :color="chevronColor" />
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { storeToRefs } from "pinia";
import UniIcons from "@/uni_modules/uni-icons/components/uni-icons/uni-icons.vue";
import { useUserStore } from "@/stores/user.js";
import { maskPhone } from "@/api/order.js";
import {
  DS_ON_SURFACE_VARIANT,
  DS_OUTLINE,
} from "@/styles/design-tokens.js";

const DEFAULT_NICKNAME = "亲爱的用户";
const LOGIN_HINT = "点击登录";

const userStore = useUserStore();
const { isLoggedIn, userInfo } = storeToRefs(userStore);

const loginLoading = ref(false);

const menuIconColor = DS_ON_SURFACE_VARIANT;
const chevronColor = DS_OUTLINE;
const avatarIconColor = DS_OUTLINE;

const menuItems = [
  {
    key: "address",
    label: "收货地址",
    icon: "location",
    url: "/pages/user/addresses",
    requireAuth: true,
  },
  {
    key: "account",
    label: "账号绑定管理",
    icon: "settings",
    url: "/pages/user/account-bind",
    requireAuth: true,
  },
  {
    key: "privacy",
    label: "隐私设置",
    icon: "locked",
    url: "/pages/user/privacy",
    requireAuth: true,
  },
];

const statusBarHeight = ref(0);
const capsulePadRight = ref(16);

function readLayoutMetrics() {
  try {
    const info = uni.getSystemInfoSync();
    let padRight = 16;

    // #ifdef MP-WEIXIN
    try {
      const menuButton = uni.getMenuButtonBoundingClientRect();
      const gap = Math.max(8, (info.windowWidth || 375) - menuButton.right);
      padRight = Math.max(16, (info.windowWidth || 375) - menuButton.left + gap);
    } catch {
      /* use default */
    }
    // #endif

    return {
      statusBarHeight: info.statusBarHeight || 0,
      capsulePadRight: padRight,
    };
  } catch {
    return { statusBarHeight: 0, capsulePadRight: 16 };
  }
}

const initialLayout = readLayoutMetrics();
statusBarHeight.value = initialLayout.statusBarHeight;
capsulePadRight.value = initialLayout.capsulePadRight;

const headerStyle = computed(() => ({
  paddingTop: `${statusBarHeight.value + 24}px`,
  paddingRight: `${capsulePadRight.value}px`,
}));

const displayName = computed(() => {
  if (!isLoggedIn.value) return LOGIN_HINT;
  const info = userInfo.value || {};
  return (
    info.nickname ||
    info.nickName ||
    info.name ||
    DEFAULT_NICKNAME
  );
});

const displayPhone = computed(() => {
  if (!isLoggedIn.value) return "";
  const info = userInfo.value || {};
  const phone = info.phone || info.mobile || "";
  return phone ? maskPhone(phone) : "";
});

function toastLoginRequired() {
  uni.showToast({ title: "请先登录", icon: "none" });
}

function navigateTo(url) {
  uni.navigateTo({
    url,
    fail: () => {
      uni.showToast({ title: "页面暂不可用", icon: "none" });
    },
  });
}

function ensureLogin() {
  if (isLoggedIn.value) return true;
  toastLoginRequired();
  return false;
}

async function tryWxLogin() {
  if (loginLoading.value) return;
  loginLoading.value = true;
  try {
    const loginRes = await new Promise((resolve, reject) => {
      uni.login({
        provider: "weixin",
        success: resolve,
        fail: reject,
      });
    });
    if (!loginRes?.code) {
      uni.showToast({ title: "登录失败，请重试", icon: "none" });
      return;
    }
    await userStore.wxLogin(loginRes.code);
    if (!userStore.isLoggedIn) {
      uni.showToast({ title: "登录失败，请重试", icon: "none" });
    }
  } catch {
    uni.showToast({ title: "登录失败，请重试", icon: "none" });
  } finally {
    loginLoading.value = false;
  }
}

function onProfileTap() {
  if (!isLoggedIn.value) {
    tryWxLogin();
    return;
  }
  navigateTo("/pages/user/profile");
}

function onMenuTap(item) {
  if (item.requireAuth && !ensureLogin()) return;
  navigateTo(item.url);
}

async function syncAuthState() {
  if (!userStore.isLoggedIn) return;
  try {
    await userStore.fetchProfile();
  } catch {
    /* 401 时由 request/unauthorized handler 清空登录态 */
  }
}

onShow(() => {
  const layout = readLayoutMetrics();
  statusBarHeight.value = layout.statusBarHeight;
  capsulePadRight.value = layout.capsulePadRight;
  syncAuthState();
});
</script>

<style lang="scss" scoped>
@use "sass:color";
@import "@/styles/design-tokens.scss";

.mine-page {
  min-height: 100vh;
  box-sizing: border-box;
  background-color: $ds-surface-container-low;
  padding-bottom: calc(#{$ds-tabbar-height} + env(safe-area-inset-bottom));
}

.mine-header {
  padding-left: $ds-card-inner-padding;
  padding-right: $ds-card-inner-padding;
  padding-bottom: $ds-gutter-y;
  background: linear-gradient(
    180deg,
    color.mix($ds-tertiary-container, $ds-surface, 16%) 0%,
    color.mix($ds-tertiary-container, $ds-surface-container-low, 6%) 55%,
    $ds-surface-container-low 100%
  );
}

.mine-header__body {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: 64px;
}

.mine-header__avatar {
  width: 56px;
  height: 56px;
  border-radius: $ds-rounded-full;
  background-color: $ds-surface-container-high;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}

.mine-header__info {
  flex: 1;
  min-width: 0;
  margin-left: $ds-gutter-x;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.mine-header__name {
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-surface;
}

.mine-header__phone {
  margin-top: 4px;
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-outline;
}

.mine-menu {
  margin: $ds-gutter-y $ds-container-padding 0;
  background-color: $ds-surface-container-lowest;
  border-radius: $ds-rounded-lg;
  overflow: hidden;
  box-shadow: $ds-shadow-sm;
}

.mine-menu__item {
  height: 48px;
  padding: 0 $ds-card-inner-padding;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid $ds-surface-container;

  &:active {
    background-color: $ds-surface-container-low;
  }
}

.mine-menu__item--last {
  border-bottom-width: 0;
}

.mine-menu__left {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-width: 0;
}

.mine-menu__label {
  margin-left: 12px;
  font-size: $ds-font-product-title-size;
  font-weight: $ds-font-product-title-weight;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
}
</style>
