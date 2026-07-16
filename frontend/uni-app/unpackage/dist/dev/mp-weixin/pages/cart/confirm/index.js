"use strict";
const common_vendor = require("../../../common/vendor.js");
const utils_services_order = require("../../../utils/services/order.js");
const api_cart = require("../../../api/cart.js");
const styles_designTokens = require("../../../styles/design-tokens.js");
if (!Math) {
  UniIcons();
}
const UniIcons = () => "../../../uni_modules/uni-icons/components/uni-icons/uni-icons.js";
const DEFAULT_PLACEHOLDER = "/static/shuijiao.jpg";
const ACTION_DEBOUNCE_MS = 300;
const NAV_BAR_EXTRA_BOTTOM = 8;
const CONFIRM_FOOTER_HEIGHT = 56;
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "index",
  setup(__props) {
    const iconColor = styles_designTokens.DS_ON_SURFACE;
    const primaryColor = styles_designTokens.DS_PRIMARY;
    const mutedIconColor = styles_designTokens.DS_OUTLINE;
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
    const pageLoading = common_vendor.ref(false);
    const payLoading = common_vendor.ref(false);
    const preview = common_vendor.ref(null);
    const addressList = common_vendor.ref([]);
    const addressPickerVisible = common_vendor.ref(false);
    const remarkVisible = common_vendor.ref(false);
    const remarkDraft = common_vendor.ref("");
    const remarkText = common_vendor.ref("");
    const remarkInputFocus = common_vendor.ref(false);
    const routeParams = common_vendor.ref(new common_vendor.UTSJSONObject({
      mode: "buy",
      product_id: null,
      sku_id: null,
      quantity: 1,
      address_id: null
    }));
    let actionDebounceTimer = null;
    const headerTotalHeight = common_vendor.computed(() => {
      return statusBarHeight.value + navBarHeight.value + NAV_BAR_EXTRA_BOTTOM;
    });
    const footerTotalHeight = common_vendor.computed(() => {
      return CONFIRM_FOOTER_HEIGHT + safeAreaBottom.value + styles_designTokens.DS_TABBAR_HEIGHT;
    });
    const headerStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingTop: `${statusBarHeight.value}px`,
        height: `${headerTotalHeight.value}px`
      });
    });
    const scrollStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingTop: `${headerTotalHeight.value}px`,
        paddingBottom: `${footerTotalHeight.value}px`
      });
    });
    const footerStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingBottom: `${safeAreaBottom.value + styles_designTokens.DS_TABBAR_HEIGHT}px`,
        height: `${CONFIRM_FOOTER_HEIGHT + safeAreaBottom.value + styles_designTokens.DS_TABBAR_HEIGHT}px`
      });
    });
    const payDisabled = common_vendor.computed(() => {
      var _a;
      return payLoading.value || !((_a = preview.value) === null || _a === void 0 ? null : _a.address);
    });
    const defaultPlaceholder = DEFAULT_PLACEHOLDER;
    function formatPrice(cents = null) {
      const yuan = (Number(cents) || 0) / 100;
      return yuan.toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }
    function runDebounced(fn = null) {
      if (actionDebounceTimer)
        return null;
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
    function loadAddressList() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        try {
          addressList.value = yield utils_services_order.fetchAddressList();
        } catch (_a) {
          addressList.value = [];
        }
      });
    }
    function loadPreview(options = new common_vendor.UTSJSONObject({})) {
      var _a, _b;
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        const _c = options.silent, silent = _c == void 0 ? false : _c;
        if (!silent) {
          pageLoading.value = true;
        }
        try {
          let data = null;
          if (routeParams.value.mode === "cart") {
            const cartItems = api_cart.readCheckoutItems();
            if (!(cartItems === null || cartItems === void 0 ? null : cartItems.length)) {
              throw new Error("结算商品已失效，请返回购物车重试");
            }
            data = utils_services_order.buildOrderPreviewFromCartItems(cartItems, routeParams.value.address_id);
          } else {
            data = yield utils_services_order.fetchOrderPreview(new common_vendor.UTSJSONObject({
              product_id: routeParams.value.product_id,
              sku_id: routeParams.value.sku_id,
              num: routeParams.value.quantity,
              address_id: routeParams.value.address_id
            }));
          }
          preview.value = data;
          routeParams.value.address_id = (_b = (_a = data.address) === null || _a === void 0 ? null : _a.id) !== null && _b !== void 0 ? _b : null;
          if (!data.address) {
            addressPickerVisible.value = true;
          }
        } catch (err) {
          preview.value = null;
          common_vendor.index.showToast({
            title: err.message || "订单加载失败",
            icon: "none"
          });
        } finally {
          pageLoading.value = false;
        }
      });
    }
    function onBack() {
      runDebounced(() => {
        common_vendor.index.navigateBack();
      });
    }
    function onMoreTap() {
      runDebounced(() => {
        common_vendor.index.showActionSheet({
          itemList: ["联系客服", "订单帮助"],
          success(res) {
            if (res.tapIndex === 0) {
              common_vendor.index.showToast({ title: "客服功能开发中", icon: "none" });
            } else if (res.tapIndex === 1) {
              common_vendor.index.showToast({ title: "如有疑问请联系客服", icon: "none" });
            }
          }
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
        common_vendor.index.navigateTo({
          url: `/pages/user/addresses?selected_id=${routeParams.value.address_id || ""}`,
          events: new common_vendor.UTSJSONObject({
            onAddressSelected(data = null) {
              if (data === null || data === void 0 ? null : data.id) {
                routeParams.value.address_id = Number(data.id);
                loadPreview(new common_vendor.UTSJSONObject({ silent: true }));
              }
            }
          }),
          fail() {
            openAddressPicker();
          }
        });
      });
    }
    function onAddressSelect(address = null) {
      routeParams.value.address_id = address.id;
      closeAddressPicker();
      loadPreview(new common_vendor.UTSJSONObject({ silent: true }));
    }
    function onAddAddressTap() {
      common_vendor.index.showToast({ title: "新增地址功能开发中", icon: "none" });
    }
    function onShopTap() {
      runDebounced(() => {
        var _a, _b;
        const shopId = (_b = (_a = preview.value) === null || _a === void 0 ? null : _a.shop) === null || _b === void 0 ? null : _b.id;
        if (!shopId)
          return null;
        common_vendor.index.navigateTo({
          url: `/pages/shop/index?id=${shopId}`,
          fail() {
            common_vendor.index.showToast({ title: "店铺页面开发中", icon: "none" });
          }
        });
      });
    }
    function onProductTap(item = null) {
      runDebounced(() => {
        if (!(item === null || item === void 0 ? null : item.product_id))
          return null;
        common_vendor.index.navigateTo({
          url: `/pages/product/detail/index?product_id=${item.product_id}`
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
    function onPayTap() {
      var _a;
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        if (payDisabled.value || actionDebounceTimer)
          return Promise.resolve(null);
        actionDebounceTimer = setTimeout(() => {
          actionDebounceTimer = null;
        }, ACTION_DEBOUNCE_MS);
        if (!((_a = preview.value) === null || _a === void 0 ? null : _a.address)) {
          openAddressPicker();
          return Promise.resolve(null);
        }
        payLoading.value = true;
        try {
          const items = preview.value.items.map((row = null) => {
            return new common_vendor.UTSJSONObject({
              product_id: row.product_id,
              sku_id: row.sku_id,
              quantity: row.quantity
            });
          });
          const order = yield utils_services_order.createOrder(new common_vendor.UTSJSONObject({
            address_id: preview.value.address.id,
            address_snap: preview.value.address,
            remark: remarkText.value || void 0,
            items
          }));
          const payResult = yield utils_services_order.payOrder(order.id, order.order_no);
          if (routeParams.value.mode === "cart") {
            api_cart.clearCheckoutItems();
          }
          const orderId = payResult.order_id || order.id;
          common_vendor.index.navigateTo({
            url: `/pages/order/result/index?order_id=${orderId}&status=success`,
            fail() {
              common_vendor.index.redirectTo({
                url: `/pages/order/index?pay_success=1&order_id=${orderId}`
              });
            }
          });
        } catch (err) {
          common_vendor.index.showToast({
            title: err.message || "下单失败",
            icon: "none"
          });
        } finally {
          payLoading.value = false;
        }
      });
    }
    common_vendor.onLoad((options = null) => {
      var _a;
      initLayout();
      const fromCart = (options === null || options === void 0 ? null : options.from) === "cart";
      const productId = Number((options === null || options === void 0 ? null : options.product_id) || (options === null || options === void 0 ? null : options.id));
      const skuId = (options === null || options === void 0 ? null : options.sku_id) ? Number(options.sku_id) : null;
      const quantity = Math.max(1, Number((_a = options === null || options === void 0 ? null : options.num) !== null && _a !== void 0 ? _a : options === null || options === void 0 ? null : options.quantity) || 1);
      const addressId = (options === null || options === void 0 ? null : options.address_id) ? Number(options.address_id) : null;
      if (fromCart) {
        routeParams.value = {
          mode: "cart",
          product_id: null,
          sku_id: null,
          quantity: 1,
          address_id: addressId
        };
      } else if (productId) {
        routeParams.value = {
          mode: "buy",
          product_id: productId,
          sku_id: skuId,
          quantity,
          address_id: addressId
        };
      } else {
        common_vendor.index.showToast({ title: "缺少结算参数", icon: "none" });
        setTimeout(() => {
          return common_vendor.index.navigateBack();
        }, 1500);
        return null;
      }
      loadAddressList().then(() => {
        return loadPreview();
      });
    });
    common_vendor.onShow(() => {
      try {
        const storedId = common_vendor.index.getStorageSync(utils_services_order.ORDER_ADDRESS_SELECT_KEY);
        if (storedId) {
          common_vendor.index.removeStorageSync(utils_services_order.ORDER_ADDRESS_SELECT_KEY);
          const nextId = Number(storedId);
          if (nextId && nextId !== routeParams.value.address_id) {
            routeParams.value.address_id = nextId;
            if (preview.value) {
              loadPreview(new common_vendor.UTSJSONObject({ silent: true }));
            }
          }
        }
      } catch (_a) {
      }
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: common_vendor.p({
          type: "back",
          size: 20,
          color: common_vendor.unref(iconColor),
          class: "data-v-8a002b2e"
        }),
        b: common_vendor.o(onBack, "69"),
        c: common_vendor.p({
          type: "more-filled",
          size: 20,
          color: common_vendor.unref(iconColor),
          class: "data-v-8a002b2e"
        }),
        d: common_vendor.o(onMoreTap, "11"),
        e: headerSideWidth.value + "px",
        f: common_vendor.s(headerStyle.value),
        g: pageLoading.value
      }, pageLoading.value ? {} : preview.value ? common_vendor.e({
        i: common_vendor.p({
          type: "location-filled",
          size: 18,
          color: common_vendor.unref(primaryColor),
          class: "data-v-8a002b2e"
        }),
        j: preview.value.address
      }, preview.value.address ? {
        k: common_vendor.t(preview.value.address.name),
        l: common_vendor.t(common_vendor.unref(utils_services_order.maskPhone)(preview.value.address.phone)),
        m: common_vendor.t(common_vendor.unref(utils_services_order.buildFullAddress)(preview.value.address))
      } : {}, {
        n: common_vendor.p({
          type: "right",
          size: 14,
          color: common_vendor.unref(mutedIconColor),
          class: "data-v-8a002b2e"
        }),
        o: !preview.value.address ? 1 : "",
        p: common_vendor.o(onAddressTap, "97"),
        q: common_vendor.p({
          type: "shop",
          size: 14,
          color: common_vendor.unref(iconColor),
          class: "data-v-8a002b2e"
        }),
        r: common_vendor.t(preview.value.shop.name),
        s: common_vendor.p({
          type: "right",
          size: 12,
          color: common_vendor.unref(mutedIconColor),
          class: "data-v-8a002b2e"
        }),
        t: common_vendor.o(onShopTap, "af"),
        v: common_vendor.f(preview.value.items, (item, k0, i0) => {
          return common_vendor.e({
            a: item.cover_img || common_vendor.unref(defaultPlaceholder),
            b: common_vendor.t(item.title),
            c: item.sku_label
          }, item.sku_label ? {
            d: common_vendor.t(item.sku_label)
          } : {}, {
            e: common_vendor.t(formatPrice(item.pay_unit_price)),
            f: item.original_unit_price > item.pay_unit_price
          }, item.original_unit_price > item.pay_unit_price ? {
            g: common_vendor.t(formatPrice(item.original_unit_price))
          } : {}, {
            h: common_vendor.t(item.quantity),
            i: `${item.cart_id || item.product_id}-${item.sku_id || 0}`,
            j: common_vendor.o(($event) => {
              return onProductTap(item);
            }, `${item.cart_id || item.product_id}-${item.sku_id || 0}`)
          });
        }),
        w: common_vendor.t(preview.value.delivery.type),
        x: common_vendor.t(preview.value.delivery.eta_text),
        y: common_vendor.t(remarkText.value || "无备注"),
        z: common_vendor.o(onRemarkTap, "6f"),
        A: common_vendor.t(formatPrice(preview.value.price.total_amount)),
        B: common_vendor.t(formatPrice(preview.value.price.freight)),
        C: common_vendor.t(formatPrice(preview.value.price.discount)),
        D: common_vendor.t(formatPrice(preview.value.price.pay_amount)),
        E: common_vendor.s(scrollStyle.value),
        F: common_vendor.t(preview.value.total_quantity),
        G: common_vendor.t(formatPrice(preview.value.price.pay_amount)),
        H: common_vendor.t(formatPrice(preview.value.price.pay_amount)),
        I: payDisabled.value ? 1 : "",
        J: common_vendor.o(onPayTap, "3e"),
        K: common_vendor.s(footerStyle.value)
      }) : {}, {
        h: preview.value,
        L: addressPickerVisible.value
      }, addressPickerVisible.value ? common_vendor.e({
        M: common_vendor.p({
          type: "closeempty",
          size: 18,
          color: common_vendor.unref(mutedIconColor),
          class: "data-v-8a002b2e"
        }),
        N: common_vendor.o(closeAddressPicker, "ab"),
        O: common_vendor.f(addressList.value, (address, k0, i0) => {
          var _a, _b;
          return {
            a: common_vendor.t(address.name),
            b: common_vendor.t(common_vendor.unref(utils_services_order.maskPhone)(address.phone)),
            c: common_vendor.t(common_vendor.unref(utils_services_order.buildFullAddress)(address)),
            d: address.id,
            e: ((_b = (_a = preview.value) == null ? void 0 : _a.address) == null ? void 0 : _b.id) === address.id ? 1 : "",
            f: common_vendor.o(($event) => {
              return onAddressSelect(address);
            }, address.id)
          };
        }),
        P: addressList.value.length === 0
      }, addressList.value.length === 0 ? {} : {}, {
        Q: common_vendor.o(onAddAddressTap, "d2"),
        R: common_vendor.o(() => {
        }, "f7"),
        S: common_vendor.o(closeAddressPicker, "ea"),
        T: common_vendor.o(() => {
        }, "84")
      }) : {}, {
        U: remarkVisible.value
      }, remarkVisible.value ? {
        V: common_vendor.p({
          type: "closeempty",
          size: 18,
          color: common_vendor.unref(mutedIconColor),
          class: "data-v-8a002b2e"
        }),
        W: common_vendor.o(closeRemarkPanel, "77"),
        X: remarkInputFocus.value,
        Y: remarkDraft.value,
        Z: common_vendor.o(($event) => {
          return remarkDraft.value = $event.detail.value;
        }, "c3"),
        aa: common_vendor.t(remarkDraft.value.length),
        ab: common_vendor.o(onRemarkSave, "f4"),
        ac: common_vendor.o(() => {
        }, "c0"),
        ad: common_vendor.o(closeRemarkPanel, "8e"),
        ae: common_vendor.o(() => {
        }, "54")
      } : {}, {
        af: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        ag: `${_ctx.u_s_b_h}px`,
        ah: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      });
      return __returned__;
    };
  }
});
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-8a002b2e"]]);
wx.createPage(MiniProgramPage);
