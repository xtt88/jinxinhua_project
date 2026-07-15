"use strict";
const common_vendor = require("../../common/vendor.js");
const utils_services_order = require("../../utils/services/order.js");
const styles_designTokens = require("../../styles/design-tokens.js");
if (!Math) {
  (UniIcons + AddressEditPopup)();
}
const UniIcons = () => "../../uni_modules/uni-icons/components/uni-icons/uni-icons.js";
const AddressEditPopup = () => "../../components/address-edit-popup.js";
const NAV_BAR_EXTRA_BOTTOM = 8;
const ACTION_DEBOUNCE_MS = 300;
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "addresses",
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
    const addressList = common_vendor.ref([]);
    const selectedId = common_vendor.ref(null);
    const editPopupVisible = common_vendor.ref(false);
    const editingAddress = common_vendor.ref(null);
    let actionDebounceTimer = null;
    let eventChannel = null;
    let skipNextShowRefresh = true;
    const headerTotalHeight = common_vendor.computed(() => {
      return statusBarHeight.value + navBarHeight.value + NAV_BAR_EXTRA_BOTTOM;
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
        paddingBottom: `${safeAreaBottom.value + 16}px`
      });
    });
    function runDebounced(fn = null) {
      if (actionDebounceTimer)
        return null;
      actionDebounceTimer = setTimeout(() => {
        actionDebounceTimer = null;
      }, ACTION_DEBOUNCE_MS);
      fn();
    }
    function buildRegionText(address = null) {
      if (!address)
        return "";
      return [address.province, address.city, address.district].filter(Boolean).join(" ");
    }
    function displayPhone(phone = null) {
      const str = String(phone || "");
      if (str.includes("*"))
        return str;
      return utils_services_order.maskPhone(str);
    }
    function resolveDefaultSelectedId(list = null, preferredId = null) {
      var _a, _b;
      if (preferredId && list.some((row = null) => {
        return row.id === preferredId;
      })) {
        return preferredId;
      }
      const defaultRow = list.find((row = null) => {
        return row.is_default;
      });
      if (defaultRow)
        return defaultRow.id;
      return (_b = (_a = list[0]) === null || _a === void 0 ? null : _a.id) !== null && _b !== void 0 ? _b : null;
    }
    function loadList(options = new common_vendor.UTSJSONObject({})) {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        const _a = options.preserveSelection, preserveSelection = _a == void 0 ? true : _a;
        pageLoading.value = true;
        try {
          const list = yield utils_services_order.fetchAddressList();
          addressList.value = Array.isArray(list) ? list : [];
          const preferred = preserveSelection ? selectedId.value : null;
          selectedId.value = resolveDefaultSelectedId(addressList.value, preferred);
        } catch (err) {
          addressList.value = [];
          common_vendor.index.showToast({
            title: (err === null || err === void 0 ? null : err.message) || "地址加载失败",
            icon: "none"
          });
        } finally {
          pageLoading.value = false;
        }
      });
    }
    function persistSelection(id = null) {
      try {
        common_vendor.index.setStorageSync(utils_services_order.ORDER_ADDRESS_SELECT_KEY, String(id));
      } catch (_a) {
      }
      if (eventChannel && typeof eventChannel.emit === "function") {
        eventChannel.emit("onAddressSelected", new common_vendor.UTSJSONObject({ id }));
      }
    }
    function onBack() {
      common_vendor.index.navigateBack(new common_vendor.UTSJSONObject({
        fail() {
          common_vendor.index.switchTab({ url: "/pages/cart/index" });
        }
      }));
    }
    function onSelect(address = null) {
      if (!(address === null || address === void 0 ? null : address.id))
        return null;
      selectedId.value = address.id;
      if (eventChannel) {
        runDebounced(() => {
          persistSelection(address.id);
          common_vendor.index.navigateBack(new common_vendor.UTSJSONObject({
            fail() {
              common_vendor.index.showToast({ title: "返回失败", icon: "none" });
            }
          }));
        });
      }
    }
    function onAddTap() {
      runDebounced(() => {
        editingAddress.value = null;
        editPopupVisible.value = true;
      });
    }
    function onEditTap(address = null) {
      runDebounced(() => {
        if (!(address === null || address === void 0 ? null : address.id))
          return null;
        editingAddress.value = Object.assign({}, address);
        editPopupVisible.value = true;
      });
    }
    function onAddressSaved(payload = null) {
      var _a;
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        const createdId = (_a = payload === null || payload === void 0 ? null : payload.address) === null || _a === void 0 ? null : _a.id;
        skipNextShowRefresh = true;
        yield loadList(new common_vendor.UTSJSONObject({ preserveSelection: true }));
        if (createdId) {
          selectedId.value = createdId;
        }
      });
    }
    common_vendor.onLoad((options = null) => {
      const metrics = readLayoutMetrics();
      statusBarHeight.value = metrics.statusBarHeight;
      navBarHeight.value = metrics.navBarHeight;
      headerSideWidth.value = metrics.headerSideWidth;
      safeAreaBottom.value = metrics.safeAreaBottom;
      const selectedFromQuery = (options === null || options === void 0 ? null : options.selected_id) ? Number(options.selected_id) : null;
      if (selectedFromQuery) {
        selectedId.value = selectedFromQuery;
      }
      try {
        const pages = getCurrentPages();
        const current = pages[pages.length - 1];
        if (current && typeof current.getOpenerEventChannel === "function") {
          eventChannel = current.getOpenerEventChannel();
        }
      } catch (_a) {
        eventChannel = null;
      }
      skipNextShowRefresh = true;
      loadList(new common_vendor.UTSJSONObject({ preserveSelection: true }));
    });
    common_vendor.onShow(() => {
      if (skipNextShowRefresh) {
        skipNextShowRefresh = false;
        return null;
      }
      loadList(new common_vendor.UTSJSONObject({ preserveSelection: true }));
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: common_vendor.p({
          type: "back",
          size: 20,
          color: common_vendor.unref(iconColor),
          class: "data-v-ab3e4bcd"
        }),
        b: common_vendor.o(onBack, "a5"),
        c: common_vendor.o(onAddTap, "e3"),
        d: headerSideWidth.value + "px",
        e: common_vendor.s(headerStyle.value),
        f: pageLoading.value
      }, pageLoading.value ? {} : common_vendor.e({
        g: addressList.value.length === 0
      }, addressList.value.length === 0 ? {} : {}, {
        h: common_vendor.f(addressList.value, (address, k0, i0) => {
          return common_vendor.e({
            a: common_vendor.t(buildRegionText(address)),
            b: common_vendor.t(address.detail),
            c: common_vendor.t(address.name),
            d: address.is_default
          }, address.is_default ? {} : {}, {
            e: common_vendor.t(displayPhone(address.phone)),
            f: selectedId.value === address.id
          }, selectedId.value === address.id ? {
            g: "ab3e4bcd-1-" + i0,
            h: common_vendor.p({
              type: "checkmarkempty",
              size: 18,
              color: common_vendor.unref(primaryColor),
              class: "data-v-ab3e4bcd"
            })
          } : {}, {
            i: "ab3e4bcd-2-" + i0,
            j: common_vendor.o(($event) => {
              return onEditTap(address);
            }, address.id),
            k: address.id,
            l: selectedId.value === address.id ? 1 : "",
            m: common_vendor.o(($event) => {
              return onSelect(address);
            }, address.id)
          });
        }),
        i: common_vendor.p({
          type: "compose",
          size: 18,
          color: common_vendor.unref(mutedIconColor),
          class: "data-v-ab3e4bcd"
        }),
        j: common_vendor.s(scrollStyle.value)
      }), {
        k: common_vendor.o(onAddressSaved, "a0"),
        l: common_vendor.o(($event) => {
          return editPopupVisible.value = $event;
        }, "96"),
        m: common_vendor.p({
          address: editingAddress.value,
          visible: editPopupVisible.value,
          class: "data-v-ab3e4bcd"
        }),
        n: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        o: `${_ctx.u_s_b_h}px`,
        p: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      });
      return __returned__;
    };
  }
});
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-ab3e4bcd"]]);
wx.createPage(MiniProgramPage);
