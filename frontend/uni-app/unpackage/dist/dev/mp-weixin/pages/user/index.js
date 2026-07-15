"use strict";
const common_vendor = require("../../common/vendor.js");
const stores_user = require("../../stores/user.js");
const utils_services_order = require("../../utils/services/order.js");
const styles_designTokens = require("../../styles/design-tokens.js");
if (!Math) {
  UniIcons();
}
const UniIcons = () => "../../uni_modules/uni-icons/components/uni-icons/uni-icons.js";
const DEFAULT_NICKNAME = "亲爱的用户";
const LOGIN_HINT = "点击登录";
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "index",
  setup(__props) {
    const userStore = stores_user.useUserStore();
    const _a = common_vendor.storeToRefs(userStore), isLoggedIn = _a.isLoggedIn, userInfo = _a.userInfo;
    const loginLoading = common_vendor.ref(false);
    const menuIconColor = styles_designTokens.DS_ON_SURFACE_VARIANT;
    const chevronColor = styles_designTokens.DS_OUTLINE;
    const avatarIconColor = styles_designTokens.DS_OUTLINE;
    const menuItems = [
      new common_vendor.UTSJSONObject({
        key: "address",
        label: "收货地址",
        icon: "location",
        url: "/pages/user/addresses",
        requireAuth: true
      }),
      new common_vendor.UTSJSONObject({
        key: "account",
        label: "账号绑定管理",
        icon: "settings",
        url: "/pages/user/account-bind",
        requireAuth: true
      }),
      new common_vendor.UTSJSONObject({
        key: "privacy",
        label: "隐私设置",
        icon: "locked",
        url: "/pages/user/privacy",
        requireAuth: true
      })
    ];
    const statusBarHeight = common_vendor.ref(0);
    const capsulePadRight = common_vendor.ref(16);
    function readLayoutMetrics() {
      try {
        const info = common_vendor.index.getSystemInfoSync();
        let padRight = 16;
        try {
          const menuButton = common_vendor.index.getMenuButtonBoundingClientRect();
          const gap = Math.max(8, (info.windowWidth || 375) - menuButton.right);
          padRight = Math.max(16, (info.windowWidth || 375) - menuButton.left + gap);
        } catch (_a2) {
        }
        return new common_vendor.UTSJSONObject({
          statusBarHeight: info.statusBarHeight || 0,
          capsulePadRight: padRight
        });
      } catch (_b) {
        return new common_vendor.UTSJSONObject({ statusBarHeight: 0, capsulePadRight: 16 });
      }
    }
    const initialLayout = readLayoutMetrics();
    statusBarHeight.value = initialLayout.statusBarHeight;
    capsulePadRight.value = initialLayout.capsulePadRight;
    const headerStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingTop: `${statusBarHeight.value + 24}px`,
        paddingRight: `${capsulePadRight.value}px`
      });
    });
    const displayName = common_vendor.computed(() => {
      if (!isLoggedIn.value)
        return LOGIN_HINT;
      const info = userInfo.value || {};
      return info.nickname || info.nickName || info.name || DEFAULT_NICKNAME;
    });
    const displayPhone = common_vendor.computed(() => {
      if (!isLoggedIn.value)
        return "";
      const info = userInfo.value || {};
      const phone = info.phone || info.mobile || "";
      return phone ? utils_services_order.maskPhone(phone) : "";
    });
    function toastLoginRequired() {
      common_vendor.index.showToast({ title: "请先登录", icon: "none" });
    }
    function navigateTo(url = null) {
      common_vendor.index.navigateTo({
        url,
        fail: () => {
          common_vendor.index.showToast({ title: "页面暂不可用", icon: "none" });
        }
      });
    }
    function ensureLogin() {
      if (isLoggedIn.value)
        return true;
      toastLoginRequired();
      return false;
    }
    function tryWxLogin() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        if (loginLoading.value)
          return Promise.resolve(null);
        loginLoading.value = true;
        try {
          const loginRes = yield new Promise((resolve, reject) => {
            common_vendor.index.login(new common_vendor.UTSJSONObject({
              provider: "weixin",
              success: resolve,
              fail: reject
            }));
          });
          if (!(loginRes === null || loginRes === void 0 ? null : loginRes.code)) {
            common_vendor.index.showToast({ title: "登录失败，请重试", icon: "none" });
            return Promise.resolve(null);
          }
          yield userStore.wxLogin(loginRes.code);
          if (!userStore.isLoggedIn) {
            common_vendor.index.showToast({ title: "登录失败，请重试", icon: "none" });
          }
        } catch (_a2) {
          common_vendor.index.showToast({ title: "登录失败，请重试", icon: "none" });
        } finally {
          loginLoading.value = false;
        }
      });
    }
    function onProfileTap() {
      if (!isLoggedIn.value) {
        tryWxLogin();
        return null;
      }
      navigateTo("/pages/user/profile");
    }
    function onMenuTap(item = null) {
      if (item.requireAuth && !ensureLogin())
        return null;
      navigateTo(item.url);
    }
    function syncAuthState() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        if (!userStore.isLoggedIn)
          return Promise.resolve(null);
        try {
          yield userStore.fetchProfile();
        } catch (_a2) {
        }
      });
    }
    common_vendor.onShow(() => {
      const layout = readLayoutMetrics();
      statusBarHeight.value = layout.statusBarHeight;
      capsulePadRight.value = layout.capsulePadRight;
      syncAuthState();
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: common_vendor.p({
          type: "person-filled",
          size: 36,
          color: common_vendor.unref(avatarIconColor),
          class: "data-v-79e6a490"
        }),
        b: common_vendor.t(displayName.value),
        c: displayPhone.value
      }, displayPhone.value ? {
        d: common_vendor.t(displayPhone.value)
      } : {}, {
        e: common_vendor.unref(isLoggedIn)
      }, common_vendor.unref(isLoggedIn) ? {
        f: common_vendor.p({
          type: "right",
          size: 14,
          color: common_vendor.unref(chevronColor),
          class: "data-v-79e6a490"
        })
      } : {}, {
        g: common_vendor.s(headerStyle.value),
        h: common_vendor.o(onProfileTap, "71"),
        i: common_vendor.f(menuItems, (item, index, i0) => {
          return {
            a: "79e6a490-2-" + i0,
            b: common_vendor.p({
              type: item.icon,
              size: 20,
              color: common_vendor.unref(menuIconColor),
              class: "data-v-79e6a490"
            }),
            c: common_vendor.t(item.label),
            d: "79e6a490-3-" + i0,
            e: item.key,
            f: index === menuItems.length - 1 ? 1 : "",
            g: common_vendor.o(($event) => {
              return onMenuTap(item);
            }, item.key)
          };
        }),
        j: common_vendor.p({
          type: "right",
          size: 14,
          color: common_vendor.unref(chevronColor),
          class: "data-v-79e6a490"
        }),
        k: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        l: `${_ctx.u_s_b_h}px`,
        m: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      });
      return __returned__;
    };
  }
});
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-79e6a490"]]);
wx.createPage(MiniProgramPage);
