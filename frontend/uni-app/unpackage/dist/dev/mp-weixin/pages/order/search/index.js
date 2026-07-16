"use strict";
const common_vendor = require("../../../common/vendor.js");
const utils_services_order = require("../../../utils/services/order.js");
const styles_designTokens = require("../../../styles/design-tokens.js");
if (!Math) {
  UniIcons();
}
const UniIcons = () => "../../../uni_modules/uni-icons/components/uni-icons/uni-icons.js";
const DEFAULT_PLACEHOLDER = "/static/shuijiao.jpg";
const PAGE_SIZE = 20;
const ACTION_DEBOUNCE_MS = 300;
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "index",
  setup(__props) {
    const iconPrimaryColor = styles_designTokens.DS_PRIMARY;
    const iconMutedColor = styles_designTokens.DS_OUTLINE;
    function readLayoutMetrics() {
      const info = common_vendor.index.getSystemInfoSync();
      let navBar = 44;
      try {
        const menuButton = common_vendor.index.getMenuButtonBoundingClientRect();
        navBar = (menuButton.top - (info.statusBarHeight || 0)) * 2 + menuButton.height;
      } catch (_a) {
      }
      return new common_vendor.UTSJSONObject({
        statusBarHeight: info.statusBarHeight || 0,
        navBarHeight: navBar
      });
    }
    const initialLayout = readLayoutMetrics();
    const statusBarHeight = common_vendor.ref(initialLayout.statusBarHeight);
    const navBarHeight = common_vendor.ref(initialLayout.navBarHeight);
    const keyword = common_vendor.ref("");
    const inputFocus = common_vendor.ref(true);
    const hasSearched = common_vendor.ref(false);
    const orders = common_vendor.ref([]);
    const currentPage = common_vendor.ref(1);
    const hasMore = common_vendor.ref(true);
    const pageLoading = common_vendor.ref(false);
    const listLoading = common_vendor.ref(false);
    const loadingMore = common_vendor.ref(false);
    let actionDebounceTimer = null;
    const headerTotalHeight = common_vendor.computed(() => {
      return statusBarHeight.value + navBarHeight.value + 8;
    });
    const headerStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingTop: `${statusBarHeight.value}px`,
        height: `${headerTotalHeight.value}px`
      });
    });
    const bodyStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingTop: `${headerTotalHeight.value}px`
      });
    });
    const defaultPlaceholder = DEFAULT_PLACEHOLDER;
    function formatPrice(cents = null) {
      const yuan = (Number(cents) || 0) / 100;
      return yuan.toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }
    function statusClass(status = null) {
      const value = utils_services_order.normalizeOrderStatus(status);
      if (value === utils_services_order.OrderStatus.COMPLETED)
        return "order-search-card__status--success";
      if (value === utils_services_order.OrderStatus.PENDING_SHIP || value === utils_services_order.OrderStatus.PENDING_RECEIVE) {
        return "order-search-card__status--primary";
      }
      if (value === utils_services_order.OrderStatus.CANCELLED || value === utils_services_order.OrderStatus.REFUNDING || value === utils_services_order.OrderStatus.REFUNDED) {
        return "order-search-card__status--muted";
      }
      if (value === utils_services_order.OrderStatus.PENDING_PAY)
        return "order-search-card__status--warning";
      return "";
    }
    function runDebounced(fn = null) {
      if (actionDebounceTimer)
        return null;
      actionDebounceTimer = setTimeout(() => {
        actionDebounceTimer = null;
      }, ACTION_DEBOUNCE_MS);
      fn();
    }
    function loadOrders(options = new common_vendor.UTSJSONObject({})) {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        const _a = options.reset, reset = _a == void 0 ? false : _a;
        const kw = keyword.value.trim();
        if (!kw)
          return Promise.resolve(null);
        if (reset) {
          currentPage.value = 1;
          hasMore.value = true;
          if (orders.value.length === 0) {
            pageLoading.value = true;
          } else {
            listLoading.value = true;
          }
        } else {
          if (!hasMore.value || loadingMore.value)
            return Promise.resolve(null);
          loadingMore.value = true;
        }
        try {
          const data = yield utils_services_order.fetchOrderList(new common_vendor.UTSJSONObject({
            page: currentPage.value,
            pageSize: PAGE_SIZE,
            tabKey: "all",
            keyword: kw
          }));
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
          common_vendor.index.showToast({
            title: err.message || "搜索失败",
            icon: "none"
          });
          if (reset) {
            orders.value = [];
          }
        } finally {
          pageLoading.value = false;
          listLoading.value = false;
          loadingMore.value = false;
        }
      });
    }
    function onBack() {
      runDebounced(() => {
        common_vendor.index.navigateBack();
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
          common_vendor.index.showToast({ title: "请输入搜索关键词", icon: "none" });
          return null;
        }
        loadOrders(new common_vendor.UTSJSONObject({ reset: true }));
      });
    }
    function onScrollToLower() {
      if (!hasMore.value || loadingMore.value || listLoading.value || pageLoading.value) {
        return null;
      }
      currentPage.value += 1;
      loadOrders(new common_vendor.UTSJSONObject({ reset: false }));
    }
    function onOrderTap(order = null) {
      runDebounced(() => {
        if (order.product_id) {
          common_vendor.index.navigateTo({
            url: `/pages/product/detail/index?product_id=${order.product_id}`
          });
        }
      });
    }
    common_vendor.onLoad((options = null) => {
      const initialKeyword = (options === null || options === void 0 ? null : options.keyword) || (options === null || options === void 0 ? null : options.q) || "";
      if (initialKeyword) {
        keyword.value = decodeURIComponent(initialKeyword);
        loadOrders(new common_vendor.UTSJSONObject({ reset: true }));
      }
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: common_vendor.p({
          type: "back",
          size: 20,
          color: common_vendor.unref(iconPrimaryColor),
          class: "data-v-7a71f599"
        }),
        b: common_vendor.o(onBack, "75"),
        c: common_vendor.p({
          type: "search",
          size: 16,
          color: common_vendor.unref(iconMutedColor),
          class: "data-v-7a71f599"
        }),
        d: inputFocus.value,
        e: common_vendor.o(onSearchConfirm, "3d"),
        f: keyword.value,
        g: common_vendor.o(($event) => {
          return keyword.value = $event.detail.value;
        }, "e7"),
        h: keyword.value
      }, keyword.value ? {
        i: common_vendor.p({
          type: "clear",
          size: 16,
          color: common_vendor.unref(iconMutedColor),
          class: "data-v-7a71f599"
        }),
        j: common_vendor.o(clearKeyword, "3e")
      } : {}, {
        k: common_vendor.o(onSearchConfirm, "38"),
        l: common_vendor.s(headerStyle.value),
        m: pageLoading.value && orders.value.length === 0
      }, pageLoading.value && orders.value.length === 0 ? {} : hasSearched.value && orders.value.length === 0 ? {} : !hasSearched.value ? {} : common_vendor.e({
        p: common_vendor.f(orders.value, (order, k0, i0) => {
          return {
            a: common_vendor.t(order.product_title),
            b: common_vendor.t(common_vendor.unref(utils_services_order.getOrderStatusLabel)(order.status)),
            c: common_vendor.n(statusClass(order.status)),
            d: order.cover_img || common_vendor.unref(defaultPlaceholder),
            e: common_vendor.t(order.order_no),
            f: common_vendor.t(order.sku_text),
            g: common_vendor.t(formatPrice(order.unit_price)),
            h: order.id,
            i: common_vendor.o(($event) => {
              return onOrderTap(order);
            }, order.id)
          };
        }),
        q: loadingMore.value
      }, loadingMore.value ? {} : !hasMore.value && orders.value.length > 0 ? {} : {}, {
        r: !hasMore.value && orders.value.length > 0,
        s: common_vendor.o(onScrollToLower, "2a")
      }), {
        n: hasSearched.value && orders.value.length === 0,
        o: !hasSearched.value,
        t: listLoading.value && orders.value.length > 0
      }, listLoading.value && orders.value.length > 0 ? {
        v: common_vendor.o(() => {
        }, "31"),
        w: common_vendor.o(() => {
        }, "fc")
      } : {}, {
        x: common_vendor.s(bodyStyle.value),
        y: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        z: `${_ctx.u_s_b_h}px`,
        A: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      });
      return __returned__;
    };
  }
});
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-7a71f599"]]);
wx.createPage(MiniProgramPage);
