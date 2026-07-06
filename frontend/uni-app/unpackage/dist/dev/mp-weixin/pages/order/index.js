"use strict";
const common_vendor = require("../../common/vendor.js");
const utils_services_order = require("../../utils/services/order.js");
const styles_designTokens = require("../../styles/design-tokens.js");
if (!Math) {
  UniIcons();
}
const UniIcons = () => "../../uni_modules/uni-icons/components/uni-icons/uni-icons.js";
const DEFAULT_PLACEHOLDER = "/static/shuijiao.jpg";
const PAGE_SIZE = 20;
const ACTION_DEBOUNCE_MS = 300;
const VIRTUAL_THRESHOLD = 20;
const ORDER_CARD_HEIGHT = 196;
const VIRTUAL_BUFFER = 4;
const TABS_SECTION_HEIGHT = 52;
const TOOLBAR_SECTION_HEIGHT = 40;
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "index",
  setup(__props) {
    const iconMutedColor = styles_designTokens.DS_OUTLINE;
    const statusTabs = utils_services_order.ORDER_STATUS_TABS;
    const filterOptions = utils_services_order.ORDER_FILTER_OPTIONS;
    function readLayoutMetrics() {
      var _a;
      const info = common_vendor.index.getSystemInfoSync();
      let navBar = 44;
      let sideWidth = 88;
      try {
        const menuButton = common_vendor.index.getMenuButtonBoundingClientRect();
        navBar = (menuButton.top - (info.statusBarHeight || 0)) * 2 + menuButton.height;
        sideWidth = Math.max(88, (info.windowWidth || 375) - menuButton.left + 8);
      } catch (_b) {
      }
      return new common_vendor.UTSJSONObject({
        statusBarHeight: info.statusBarHeight || 0,
        navBarHeight: navBar,
        headerSideWidth: sideWidth,
        safeAreaBottom: ((_a = info.safeAreaInsets) === null || _a === void 0 ? null : _a.bottom) || 0
      });
    }
    const initialLayout = readLayoutMetrics();
    const statusBarHeight = common_vendor.ref(initialLayout.statusBarHeight);
    const navBarHeight = common_vendor.ref(initialLayout.navBarHeight);
    const headerSideWidth = common_vendor.ref(initialLayout.headerSideWidth);
    const safeAreaBottom = common_vendor.ref(initialLayout.safeAreaBottom);
    const orders = common_vendor.ref([]);
    const totalCount = common_vendor.ref(0);
    const currentPage = common_vendor.ref(1);
    const hasMore = common_vendor.ref(true);
    const pageLoading = common_vendor.ref(false);
    const listLoading = common_vendor.ref(false);
    const loadingMore = common_vendor.ref(false);
    const hasLoadedOnce = common_vendor.ref(false);
    const activeTabKey = common_vendor.ref("all");
    const activeTabScrollId = common_vendor.ref("order-tab-all");
    const statusFilters = common_vendor.ref([]);
    const draftStatusFilters = common_vendor.ref([]);
    const manageMode = common_vendor.ref(false);
    const selectedOrderIds = common_vendor.ref([]);
    const filterVisible = common_vendor.ref(false);
    const addingCartOrderId = common_vendor.ref(null);
    const scrollTop = common_vendor.ref(0);
    let actionDebounceTimer = null;
    const headerTotalHeight = common_vendor.computed(() => {
      return statusBarHeight.value + navBarHeight.value + 8;
    });
    common_vendor.computed(() => {
      return styles_designTokens.DS_TABBAR_HEIGHT + safeAreaBottom.value;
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
    const filterPanelTop = common_vendor.computed(() => {
      return headerTotalHeight.value + TABS_SECTION_HEIGHT + TOOLBAR_SECTION_HEIGHT;
    });
    const filterMaskStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        top: `${filterPanelTop.value}px`
      });
    });
    const useVirtualList = common_vendor.computed(() => {
      return orders.value.length > VIRTUAL_THRESHOLD;
    });
    const virtualStartIndex = common_vendor.computed(() => {
      if (!useVirtualList.value)
        return 0;
      return Math.max(0, Math.floor(scrollTop.value / ORDER_CARD_HEIGHT) - VIRTUAL_BUFFER);
    });
    const virtualEndIndex = common_vendor.computed(() => {
      if (!useVirtualList.value)
        return orders.value.length;
      const visibleCount = Math.ceil(520 / ORDER_CARD_HEIGHT);
      return Math.min(orders.value.length, virtualStartIndex.value + visibleCount + VIRTUAL_BUFFER * 2);
    });
    const displayOrders = common_vendor.computed(() => {
      if (!useVirtualList.value) {
        return orders.value;
      }
      return orders.value.slice(virtualStartIndex.value, virtualEndIndex.value);
    });
    const topSpacerHeight = common_vendor.computed(() => {
      return virtualStartIndex.value * ORDER_CARD_HEIGHT;
    });
    const bottomSpacerHeight = common_vendor.computed(() => {
      if (!useVirtualList.value)
        return 0;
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
    function formatPrice(cents = null) {
      const yuan = (Number(cents) || 0) / 100;
      return yuan.toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }
    function statusClass(status = null) {
      const value = Number(status);
      if (value === 3)
        return "order-card__status--success";
      if (value === 2 || value === 1)
        return "order-card__status--primary";
      if (value === 4)
        return "order-card__status--muted";
      if (value === 5 || value === 6)
        return "order-card__status--muted";
      if (value === 0)
        return "order-card__status--warning";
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
        const _a = options.reset, reset = _a == void 0 ? false : _a, _b = options.silent, silent = _b == void 0 ? false : _b;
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
          if (!hasMore.value || loadingMore.value)
            return Promise.resolve(null);
          loadingMore.value = true;
        }
        try {
          const data = yield utils_services_order.fetchOrderList(new common_vendor.UTSJSONObject({
            page: currentPage.value,
            pageSize: PAGE_SIZE,
            tabKey: activeTabKey.value,
            statusFilters: statusFilters.value
          }));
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
          common_vendor.index.showToast({
            title: err.message || "订单加载失败",
            icon: "none"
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
      });
    }
    function onSearchTap() {
      runDebounced(() => {
        common_vendor.index.navigateTo({
          url: "/pages/order/search/index",
          fail: () => {
            common_vendor.index.showToast({ title: "搜索页暂未开放", icon: "none" });
          }
        });
      });
    }
    function onTabChange(key = null) {
      if (activeTabKey.value === key || listLoading.value)
        return null;
      runDebounced(() => {
        activeTabKey.value = key;
        activeTabScrollId.value = `order-tab-${key}`;
        loadOrders(new common_vendor.UTSJSONObject({ reset: true }));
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
    function isDraftFilterSelected(value = null) {
      return draftStatusFilters.value.includes(Number(value));
    }
    function toggleDraftFilter(value = null) {
      const num = Number(value);
      const index = draftStatusFilters.value.indexOf(num);
      if (index >= 0) {
        draftStatusFilters.value = draftStatusFilters.value.filter((row) => {
          return row !== num;
        });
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
        loadOrders(new common_vendor.UTSJSONObject({ reset: true }));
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
    function isOrderSelected(order = null) {
      return selectedOrderIds.value.includes(order.id);
    }
    function onOrderCheckTap(order = null) {
      const ids = selectedOrderIds.value;
      const index = ids.indexOf(order.id);
      if (index >= 0) {
        selectedOrderIds.value = ids.filter((id) => {
          return id !== order.id;
        });
      } else {
        selectedOrderIds.value = [...ids, order.id];
      }
    }
    function isAddCartDisabled(order = null) {
      return addingCartOrderId.value === order.id || !order.product_id;
    }
    function onAddToCart(order = null) {
      if (isAddCartDisabled(order))
        return null;
      runDebounced(() => {
        addingCartOrderId.value = order.id;
        common_vendor.index.navigateTo({
          url: `/pages/product/detail/index?product_id=${order.product_id}&open_sku=cart`,
          complete: () => {
            addingCartOrderId.value = null;
          },
          fail: () => {
            addingCartOrderId.value = null;
            common_vendor.index.showToast({ title: "商品详情页暂未开放", icon: "none" });
          }
        });
      });
    }
    function onBuyAgain(order = null) {
      if (!order.product_id) {
        common_vendor.index.showToast({ title: "商品信息缺失", icon: "none" });
        return null;
      }
      runDebounced(() => {
        common_vendor.index.navigateTo({
          url: `/pages/product/detail/index?product_id=${order.product_id}`,
          fail: () => {
            common_vendor.index.showToast({ title: "商品详情页暂未开放", icon: "none" });
          }
        });
      });
    }
    function onScroll(event = null) {
      var _a;
      scrollTop.value = ((_a = event.detail) === null || _a === void 0 ? null : _a.scrollTop) || 0;
    }
    function onScrollToLower() {
      if (!hasMore.value || loadingMore.value || listLoading.value || pageLoading.value) {
        return null;
      }
      currentPage.value += 1;
      loadOrders(new common_vendor.UTSJSONObject({ reset: false }));
    }
    common_vendor.onLoad(() => {
      initLayout();
      loadOrders(new common_vendor.UTSJSONObject({ reset: true }));
    });
    common_vendor.onShow(() => {
      if (hasLoadedOnce.value) {
        loadOrders(new common_vendor.UTSJSONObject({ reset: true, silent: true }));
      }
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: common_vendor.p({
          type: "search",
          size: 16,
          color: common_vendor.unref(iconMutedColor),
          class: "data-v-17a44f9d"
        }),
        b: common_vendor.o(onSearchTap, "6c"),
        c: headerSideWidth.value + "px",
        d: common_vendor.s(headerStyle.value),
        e: common_vendor.f(common_vendor.unref(statusTabs), (tab, k0, i0) => {
          return {
            a: common_vendor.t(tab.label),
            b: activeTabKey.value === tab.key ? 1 : "",
            c: common_vendor.sei("order-tab-" + tab.key, "view"),
            d: tab.key,
            e: activeTabKey.value === tab.key ? 1 : "",
            f: common_vendor.o(($event) => {
              return onTabChange(tab.key);
            }, tab.key)
          };
        }),
        f: activeTabScrollId.value,
        g: common_vendor.p({
          type: "tune",
          size: 16,
          color: common_vendor.unref(iconMutedColor),
          class: "data-v-17a44f9d"
        }),
        h: common_vendor.o(onFilterTap, "a8"),
        i: common_vendor.p({
          type: "gear",
          size: 16,
          color: common_vendor.unref(iconMutedColor),
          class: "data-v-17a44f9d"
        }),
        j: common_vendor.t(manageMode.value ? "完成" : "管理"),
        k: common_vendor.o(onManageTap, "8f"),
        l: common_vendor.t(totalCount.value),
        m: pageLoading.value && orders.value.length === 0
      }, pageLoading.value && orders.value.length === 0 ? {} : orders.value.length === 0 ? {} : common_vendor.e({
        o: useVirtualList.value
      }, useVirtualList.value ? {
        p: topSpacerHeight.value + "px"
      } : {}, {
        q: common_vendor.f(displayOrders.value, (order, k0, i0) => {
          return common_vendor.e(manageMode.value ? common_vendor.e({
            a: isOrderSelected(order)
          }, isOrderSelected(order) ? {} : {}, {
            b: isOrderSelected(order) ? 1 : "",
            c: common_vendor.o(($event) => {
              return onOrderCheckTap(order);
            }, order.id)
          }) : {}, {
            d: common_vendor.t(order.product_title),
            e: common_vendor.t(common_vendor.unref(utils_services_order.getOrderStatusLabel)(order.status)),
            f: common_vendor.n(statusClass(order.status)),
            g: order.cover_img || common_vendor.unref(defaultPlaceholder),
            h: common_vendor.t(order.sku_text),
            i: common_vendor.t(order.quantity),
            j: common_vendor.t(formatPrice(order.unit_price))
          }, !manageMode.value ? {
            k: isAddCartDisabled(order) ? 1 : "",
            l: common_vendor.o(($event) => {
              return onAddToCart(order);
            }, order.id),
            m: common_vendor.o(($event) => {
              return onBuyAgain(order);
            }, order.id)
          } : {}, {
            n: order.id
          });
        }),
        r: manageMode.value,
        s: !manageMode.value,
        t: useVirtualList.value
      }, useVirtualList.value ? {
        v: bottomSpacerHeight.value + "px"
      } : {}, {
        w: loadingMore.value
      }, loadingMore.value ? {} : !hasMore.value && orders.value.length > 0 ? {} : {}, {
        x: !hasMore.value && orders.value.length > 0,
        y: common_vendor.o(onScroll, "c5"),
        z: common_vendor.o(onScrollToLower, "18")
      }), {
        n: orders.value.length === 0,
        A: listLoading.value && orders.value.length > 0
      }, listLoading.value && orders.value.length > 0 ? {
        B: common_vendor.o(() => {
        }, "0d"),
        C: common_vendor.o(() => {
        }, "e8")
      } : {}, {
        D: common_vendor.s(bodyStyle.value),
        E: filterVisible.value
      }, filterVisible.value ? {
        F: common_vendor.f(common_vendor.unref(filterOptions), (option, k0, i0) => {
          return {
            a: common_vendor.t(option.label),
            b: isDraftFilterSelected(option.value) ? 1 : "",
            c: option.value,
            d: isDraftFilterSelected(option.value) ? 1 : "",
            e: common_vendor.o(($event) => {
              return toggleDraftFilter(option.value);
            }, option.value)
          };
        }),
        G: common_vendor.o(resetDraftFilters, "bc"),
        H: common_vendor.o(confirmFilters, "9a"),
        I: common_vendor.o(() => {
        }, "5c"),
        J: common_vendor.s(filterMaskStyle.value),
        K: common_vendor.o(closeFilterPanel, "e6")
      } : {}, {
        L: addingCartOrderId.value
      }, addingCartOrderId.value ? {
        M: common_vendor.o(() => {
        }, "fc"),
        N: common_vendor.o(() => {
        }, "07")
      } : {}, {
        O: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        P: `${_ctx.u_s_b_h}px`,
        Q: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      });
      return __returned__;
    };
  }
});
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-17a44f9d"]]);
wx.createPage(MiniProgramPage);
