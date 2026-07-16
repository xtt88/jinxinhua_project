"use strict";
const common_vendor = require("../../common/vendor.js");
const api_cart = require("../../api/cart.js");
const utils_services_cart = require("../../utils/services/cart.js");
const NAV_BAR_EXTRA_BOTTOM = 8;
const TOOLBAR_HEIGHT = 32;
const SEARCH_PANEL_HEIGHT = 52;
const VIRTUAL_THRESHOLD = 30;
const ITEM_HEIGHT = 140;
const VIRTUAL_BUFFER = 4;
const SELECTION_DEBOUNCE_MS = 300;
const QTY_SYNC_DEBOUNCE_MS = 350;
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "index",
  setup(__props) {
    function readLayoutMetrics() {
      const info = common_vendor.index.getSystemInfoSync();
      let navBar = 44;
      let sideWidth = 88;
      try {
        const menuButton = common_vendor.index.getMenuButtonBoundingClientRect();
        navBar = (menuButton.top - (info.statusBarHeight || 0)) * 2 + menuButton.height;
        sideWidth = Math.max(88, (info.windowWidth || 375) - menuButton.left + 8);
      } catch (_a) {
      }
      return new common_vendor.UTSJSONObject({
        statusBarHeight: info.statusBarHeight || 0,
        navBarHeight: navBar,
        headerSideWidth: sideWidth
      });
    }
    const initialLayout = readLayoutMetrics();
    const statusBarHeight = common_vendor.ref(initialLayout.statusBarHeight);
    const navBarHeight = common_vendor.ref(initialLayout.navBarHeight);
    const headerSideWidth = common_vendor.ref(initialLayout.headerSideWidth);
    const scrollTop = common_vendor.ref(0);
    const cartItems = common_vendor.ref([]);
    const pageLoading = common_vendor.ref(false);
    const hasLoadedOnce = common_vendor.ref(false);
    const actionLoading = common_vendor.ref(false);
    const manageMode = common_vendor.ref(false);
    const searchPanelOpen = common_vendor.ref(false);
    const searchInputFocus = common_vendor.ref(false);
    const searchKeyword = common_vendor.ref("");
    const appliedSearchKeyword = common_vendor.ref("");
    let selectionDebounceTimer = null;
    const pendingSelectionUpdates = /* @__PURE__ */ new Map();
    const qtySyncTimers = /* @__PURE__ */ new Map();
    const qtyPendingTargets = /* @__PURE__ */ new Map();
    const qtyBusyMap = common_vendor.ref(new common_vendor.UTSJSONObject({}));
    const headerTotalHeight = common_vendor.computed(() => {
      return statusBarHeight.value + navBarHeight.value + TOOLBAR_HEIGHT + NAV_BAR_EXTRA_BOTTOM;
    });
    const showHeaderDelete = common_vendor.computed(() => {
      return manageMode.value && selectedCount.value > 0;
    });
    const headerStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingTop: `${statusBarHeight.value}px`,
        height: `${headerTotalHeight.value}px`
      });
    });
    const contentStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingTop: `${headerTotalHeight.value + (searchPanelOpen.value ? SEARCH_PANEL_HEIGHT : 0)}px`
      });
    });
    const visibleCartItems = common_vendor.computed(() => {
      const kw = appliedSearchKeyword.value.trim().toLowerCase();
      if (!kw) {
        return cartItems.value;
      }
      return cartItems.value.filter((item) => {
        const productName = (item.product_name || "").toLowerCase();
        return productName.includes(kw);
      });
    });
    const searchNoResult = common_vendor.computed(() => {
      return appliedSearchKeyword.value.trim().length > 0 && visibleCartItems.value.length === 0;
    });
    const useVirtualList = common_vendor.computed(() => {
      return visibleCartItems.value.length > VIRTUAL_THRESHOLD;
    });
    const virtualStartIndex = common_vendor.computed(() => {
      if (!useVirtualList.value)
        return 0;
      return Math.max(0, Math.floor(scrollTop.value / ITEM_HEIGHT) - VIRTUAL_BUFFER);
    });
    const virtualEndIndex = common_vendor.computed(() => {
      if (!useVirtualList.value)
        return visibleCartItems.value.length;
      const visibleCount = Math.ceil(480 / ITEM_HEIGHT);
      return Math.min(visibleCartItems.value.length, virtualStartIndex.value + visibleCount + VIRTUAL_BUFFER * 2);
    });
    const displayItems = common_vendor.computed(() => {
      if (!useVirtualList.value) {
        return visibleCartItems.value;
      }
      return visibleCartItems.value.slice(virtualStartIndex.value, virtualEndIndex.value);
    });
    const topSpacerHeight = common_vendor.computed(() => {
      return virtualStartIndex.value * ITEM_HEIGHT;
    });
    const bottomSpacerHeight = common_vendor.computed(() => {
      if (!useVirtualList.value)
        return 0;
      return (visibleCartItems.value.length - virtualEndIndex.value) * ITEM_HEIGHT;
    });
    const purchasableItems = common_vendor.computed(() => {
      return cartItems.value.filter((item) => {
        return isItemNormal(item);
      });
    });
    const selectableItems = common_vendor.computed(() => {
      if (manageMode.value) {
        return cartItems.value;
      }
      return purchasableItems.value;
    });
    const selectedItems = common_vendor.computed(() => {
      return cartItems.value.filter((item) => {
        return item.is_selected && isItemNormal(item);
      });
    });
    const selectedCount = common_vendor.computed(() => {
      if (manageMode.value) {
        return cartItems.value.filter((item) => {
          return item.is_selected;
        }).length;
      }
      return selectedItems.value.length;
    });
    const isAllSelected = common_vendor.computed(() => {
      const list = selectableItems.value;
      if (list.length === 0)
        return false;
      return list.every((item) => {
        return item.is_selected;
      });
    });
    const totalPriceCents = common_vendor.computed(() => {
      return selectedItems.value.reduce((sum, item) => {
        return sum + (Number(item.min_price) || 0) * (Number(item.quantity) || 1);
      }, 0);
    });
    const totalPriceText = common_vendor.computed(() => {
      return formatPrice(totalPriceCents.value);
    });
    const canCheckout = common_vendor.computed(() => {
      return selectedItems.value.length > 0 && !actionLoading.value;
    });
    const canDelete = common_vendor.computed(() => {
      return selectedCount.value > 0 && !actionLoading.value;
    });
    function initLayout() {
      const metrics = readLayoutMetrics();
      statusBarHeight.value = metrics.statusBarHeight;
      navBarHeight.value = metrics.navBarHeight;
      headerSideWidth.value = metrics.headerSideWidth;
    }
    function loadCartList(options = new common_vendor.UTSJSONObject({})) {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        const _a = options.silent, silent = _a == void 0 ? false : _a;
        const isFirstLoad = !hasLoadedOnce.value && cartItems.value.length === 0;
        if (!silent && isFirstLoad) {
          pageLoading.value = true;
        }
        try {
          const list = yield utils_services_cart.fetchCartList();
          cartItems.value = (Array.isArray(list) ? list : []).map(normalizeCartItem);
          hasLoadedOnce.value = true;
        } catch (err) {
          if (!silent || cartItems.value.length === 0) {
            common_vendor.index.showToast({
              title: err.message || "购物车加载失败",
              icon: "none"
            });
          }
          if (!hasLoadedOnce.value) {
            cartItems.value = [];
          }
        } finally {
          pageLoading.value = false;
        }
      });
    }
    function isItemSelectable(item = null) {
      if (manageMode.value) {
        return true;
      }
      return isItemNormal(item);
    }
    function canToggleItem(item = null) {
      if (actionLoading.value)
        return false;
      if (manageMode.value)
        return true;
      return isItemNormal(item);
    }
    function isItemSelected(item = null) {
      return Boolean(item.is_selected);
    }
    function productFullName(item = null) {
      const brand = item.brand_name || "";
      const name = item.product_name || "";
      if (brand && name) {
        return `${brand} ${name}`;
      }
      return brand || name;
    }
    function formatPrice(cents = null) {
      const yuan = (Number(cents) || 0) / 100;
      return yuan.toFixed(2);
    }
    function getItemStatusLabel(item = null) {
      const status = utils_services_cart.getCartItemStatus(item);
      if (status === "off_shelf")
        return "商品下架";
      if (status === "out_of_stock")
        return "款式缺货";
      return "";
    }
    function isItemNormal(item = null) {
      return utils_services_cart.getCartItemStatus(item) === "normal";
    }
    function onSearchTap() {
      searchPanelOpen.value = !searchPanelOpen.value;
      if (searchPanelOpen.value) {
        searchInputFocus.value = false;
        setTimeout(() => {
          searchInputFocus.value = true;
        }, 50);
        return null;
      }
      clearCartSearch();
    }
    function onSearchConfirm() {
      appliedSearchKeyword.value = searchKeyword.value.trim();
      scrollTop.value = 0;
    }
    function clearCartSearch() {
      searchKeyword.value = "";
      appliedSearchKeyword.value = "";
      searchInputFocus.value = false;
    }
    function normalizeCartItem(raw = null) {
      return new common_vendor.UTSJSONObject(Object.assign(Object.assign({}, raw), { cover_img: utils_services_cart.resolveCoverImg(raw), is_selected: Boolean(raw.is_selected) && utils_services_cart.getCartItemStatus(raw) === "normal" }));
    }
    function queueSelectionSync(id = null, selected = null) {
      pendingSelectionUpdates.set(id, selected);
      if (selectionDebounceTimer) {
        clearTimeout(selectionDebounceTimer);
      }
      selectionDebounceTimer = setTimeout(syncPendingSelections, SELECTION_DEBOUNCE_MS);
    }
    function syncPendingSelections() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        if (pendingSelectionUpdates.size === 0)
          return Promise.resolve(null);
        const updates = Array.from(pendingSelectionUpdates.entries()).map((_a) => {
          var _b = common_vendor.__read(_a, 2), id = _b[0], selected = _b[1];
          return new common_vendor.UTSJSONObject({
            id,
            selected
          });
        });
        pendingSelectionUpdates.clear();
        actionLoading.value = true;
        try {
          yield utils_services_cart.batchUpdateCartSelection(updates);
        } catch (err) {
          common_vendor.index.showToast({
            title: err.message || "更新勾选状态失败",
            icon: "none"
          });
          yield loadCartList(new common_vendor.UTSJSONObject({ silent: true }));
        } finally {
          actionLoading.value = false;
        }
      });
    }
    function setItemSelected(item = null, selected = null) {
      if (!canToggleItem(item) && !(item.is_selected && !selected))
        return null;
      const index = cartItems.value.findIndex((row) => {
        return row.id === item.id;
      });
      if (index < 0)
        return null;
      cartItems.value[index] = Object.assign(Object.assign({}, cartItems.value[index]), { is_selected: selected });
      if (!manageMode.value && !isItemNormal(item)) {
        return null;
      }
      queueSelectionSync(item.id, selected);
    }
    function onItemCheckTap(item = null) {
      if (!canToggleItem(item))
        return null;
      setItemSelected(item, !item.is_selected);
    }
    function onSelectAllTap() {
      if (selectableItems.value.length === 0 || actionLoading.value)
        return null;
      const nextSelected = !isAllSelected.value;
      const targetIds = new Set(selectableItems.value.map((item) => {
        return item.id;
      }));
      const updates = [];
      cartItems.value = cartItems.value.map((item) => {
        if (!targetIds.has(item.id)) {
          return item;
        }
        updates.push({ id: item.id, selected: nextSelected });
        return new common_vendor.UTSJSONObject(Object.assign(Object.assign({}, item), { is_selected: nextSelected }));
      });
      pendingSelectionUpdates.clear();
      if (selectionDebounceTimer) {
        clearTimeout(selectionDebounceTimer);
        selectionDebounceTimer = null;
      }
      actionLoading.value = true;
      utils_services_cart.batchUpdateCartSelection(updates).catch((err = null) => {
        common_vendor.index.showToast({
          title: err.message || "全选操作失败",
          icon: "none"
        });
        return loadCartList();
      }).finally(() => {
        actionLoading.value = false;
      });
    }
    function toggleManageMode() {
      manageMode.value = !manageMode.value;
    }
    function onHeaderDelete() {
      if (!canDelete.value)
        return null;
      onBatchDelete();
    }
    function onReselect(item = null) {
      common_vendor.index.navigateTo({
        url: `/pages/product/detail?product_id=${item.product_id}`,
        fail: () => {
          common_vendor.index.showToast({
            title: "商品详情页暂未开放",
            icon: "none"
          });
        }
      });
    }
    function isQtyBusy(id = null) {
      return Boolean(qtyBusyMap.value[id]);
    }
    function setQtyBusy(id = null, busy = null) {
      const next = new common_vendor.UTSJSONObject(Object.assign({}, qtyBusyMap.value));
      if (busy) {
        next[id] = true;
      } else {
        delete next[id];
      }
      qtyBusyMap.value = next;
    }
    function resolveMaxStock(item = null) {
      const stock = Number(item.sku_stock);
      if (Number.isFinite(stock) && stock > 0) {
        return stock;
      }
      return null;
    }
    function isAtStockLimit(item = null) {
      const max = resolveMaxStock(item);
      if (max == null)
        return false;
      return Number(item.quantity) >= max;
    }
    function applyOptimisticQuantity(id = null, quantity = null) {
      const index = cartItems.value.findIndex((row) => {
        return row.id === id;
      });
      if (index < 0)
        return null;
      cartItems.value[index] = Object.assign(Object.assign({}, cartItems.value[index]), { quantity });
    }
    function scheduleQtySync(id = null, quantity = null) {
      qtyPendingTargets.set(id, quantity);
      const existing = common_vendor.UTS.mapGet(qtySyncTimers, id);
      if (existing) {
        clearTimeout(existing);
      }
      qtySyncTimers.set(id, setTimeout(() => {
        flushQtySync(id);
      }, QTY_SYNC_DEBOUNCE_MS));
    }
    function flushQtySync(id = null) {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        qtySyncTimers.delete(id);
        const quantity = common_vendor.UTS.mapGet(qtyPendingTargets, id);
        qtyPendingTargets.delete(id);
        if (quantity == null)
          return Promise.resolve(null);
        setQtyBusy(id, true);
        try {
          yield utils_services_cart.updateCartQuantity(id, quantity);
        } catch (err) {
          common_vendor.index.showToast({
            title: err.message || "更新数量失败",
            icon: "none"
          });
          yield loadCartList(new common_vendor.UTSJSONObject({ silent: true }));
        } finally {
          setQtyBusy(id, false);
        }
      });
    }
    function onQtyPlus(item = null) {
      if (!isItemNormal(item) || isQtyBusy(item.id) || actionLoading.value)
        return null;
      const current = Math.max(1, Number(item.quantity) || 1);
      const max = resolveMaxStock(item);
      if (max != null && current >= max) {
        common_vendor.index.showToast({ title: "已达库存上限", icon: "none" });
        return null;
      }
      const next = max != null ? Math.min(current + 1, max) : current + 1;
      applyOptimisticQuantity(item.id, next);
      scheduleQtySync(item.id, next);
    }
    function onQtyMinus(item = null) {
      if (!isItemNormal(item) || isQtyBusy(item.id) || actionLoading.value)
        return null;
      const current = Math.max(1, Number(item.quantity) || 1);
      if (current <= 1) {
        confirmRemoveCartItem(item);
        return null;
      }
      const next = current - 1;
      applyOptimisticQuantity(item.id, next);
      scheduleQtySync(item.id, next);
    }
    function confirmRemoveCartItem(item = null) {
      common_vendor.index.showModal(new common_vendor.UTSJSONObject({
        title: "提示",
        content: "是否从购物车移除该商品？",
        confirmText: "移除",
        cancelText: "取消",
        success: (res) => {
          if (res.confirm) {
            removeCartItemById(item.id);
          }
        }
      }));
    }
    function removeCartItemById(id = null) {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        const timer = common_vendor.UTS.mapGet(qtySyncTimers, id);
        if (timer) {
          clearTimeout(timer);
          qtySyncTimers.delete(id);
        }
        qtyPendingTargets.delete(id);
        const snapshot = cartItems.value.slice();
        cartItems.value = cartItems.value.filter((row) => {
          return row.id !== id;
        });
        setQtyBusy(id, true);
        actionLoading.value = true;
        try {
          yield utils_services_cart.deleteCartItem(id);
        } catch (err) {
          cartItems.value = snapshot;
          common_vendor.index.showToast({
            title: err.message || "移除失败",
            icon: "none"
          });
        } finally {
          setQtyBusy(id, false);
          actionLoading.value = false;
        }
      });
    }
    function onCheckout() {
      if (!canCheckout.value)
        return null;
      const items = selectedItems.value.map((item) => {
        var _a;
        return new common_vendor.UTSJSONObject({
          id: item.id,
          product_id: item.product_id,
          sku_id: (_a = item.sku_id) !== null && _a !== void 0 ? _a : null,
          quantity: item.quantity,
          brand_name: item.brand_name,
          product_name: item.product_name,
          min_price: item.min_price,
          cover_img: item.cover_img || utils_services_cart.resolveCoverImg(item),
          main_images: item.main_images,
          sku_label: item.sku_label || ""
        });
      });
      try {
        api_cart.saveCheckoutItems(items);
      } catch (err) {
        common_vendor.index.showToast({
          title: err.message || "结算数据保存失败",
          icon: "none"
        });
        return null;
      }
      common_vendor.index.navigateTo({
        url: "/pages/cart/confirm/index?from=cart",
        fail(err) {
          common_vendor.index.showToast({
            title: err.errMsg || "跳转失败，请重试",
            icon: "none"
          });
        }
      });
    }
    function onBatchDelete() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        if (!canDelete.value)
          return Promise.resolve(null);
        const ids = cartItems.value.filter((item) => {
          return item.is_selected;
        }).map((item) => {
          return item.id;
        });
        if (ids.length === 0)
          return Promise.resolve(null);
        actionLoading.value = true;
        try {
          yield utils_services_cart.batchDeleteCartItems(ids);
          manageMode.value = false;
          yield loadCartList(new common_vendor.UTSJSONObject({ silent: true }));
          common_vendor.index.showToast({
            title: "删除成功",
            icon: "success"
          });
        } catch (err) {
          common_vendor.index.showToast({
            title: err.message || "删除失败",
            icon: "none"
          });
        } finally {
          actionLoading.value = false;
        }
      });
    }
    function onScroll(event = null) {
      var _a;
      scrollTop.value = ((_a = event.detail) === null || _a === void 0 ? null : _a.scrollTop) || 0;
    }
    common_vendor.onLoad(() => {
      initLayout();
      loadCartList();
    });
    common_vendor.onShow(() => {
      if (hasLoadedOnce.value) {
        loadCartList(new common_vendor.UTSJSONObject({ silent: true }));
      }
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: common_vendor.t(cartItems.value.length),
        b: searchPanelOpen.value ? 1 : "",
        c: common_vendor.o(onSearchTap, "b0"),
        d: common_vendor.t(manageMode.value ? "完成" : "管理"),
        e: common_vendor.o(toggleManageMode, "43"),
        f: showHeaderDelete.value
      }, showHeaderDelete.value ? {
        g: !canDelete.value ? 1 : "",
        h: common_vendor.o(onHeaderDelete, "48")
      } : {}, {
        i: headerSideWidth.value + "px",
        j: common_vendor.s(headerStyle.value),
        k: searchPanelOpen.value
      }, searchPanelOpen.value ? {
        l: searchInputFocus.value,
        m: common_vendor.o(onSearchConfirm, "45"),
        n: searchKeyword.value,
        o: common_vendor.o(($event) => {
          return searchKeyword.value = $event.detail.value;
        }, "4d"),
        p: common_vendor.o(onSearchConfirm, "81"),
        q: headerTotalHeight.value + "px"
      } : {}, {
        r: pageLoading.value && cartItems.value.length === 0
      }, pageLoading.value && cartItems.value.length === 0 ? {} : cartItems.value.length === 0 ? {} : searchNoResult.value ? {} : common_vendor.e({
        v: useVirtualList.value
      }, useVirtualList.value ? {
        w: topSpacerHeight.value + "px"
      } : {}, {
        x: common_vendor.f(displayItems.value, (item, k0, i0) => {
          return common_vendor.e({
            a: isItemSelected(item)
          }, isItemSelected(item) ? {} : {}, {
            b: isItemSelected(item) ? 1 : "",
            c: !isItemSelectable(item) ? 1 : "",
            d: common_vendor.o(($event) => {
              return onItemCheckTap(item);
            }, item.id),
            e: item.cover_img,
            f: getItemStatusLabel(item)
          }, getItemStatusLabel(item) ? {
            g: common_vendor.t(getItemStatusLabel(item))
          } : {}, {
            h: common_vendor.t(productFullName(item)),
            i: !isItemSelectable(item) ? 1 : "",
            j: isItemNormal(item)
          }, isItemNormal(item) ? {} : {}, {
            k: common_vendor.unref(utils_services_cart.getCartItemStatus)(item) === "out_of_stock"
          }, common_vendor.unref(utils_services_cart.getCartItemStatus)(item) === "out_of_stock" ? {
            l: common_vendor.o(($event) => {
              return onReselect(item);
            }, item.id)
          } : common_vendor.unref(utils_services_cart.getCartItemStatus)(item) === "off_shelf" ? {} : {
            n: common_vendor.t(formatPrice(item.min_price)),
            o: isQtyBusy(item.id) ? 1 : "",
            p: common_vendor.o(($event) => {
              return onQtyMinus(item);
            }, item.id),
            q: common_vendor.t(item.quantity),
            r: isQtyBusy(item.id) || isAtStockLimit(item) ? 1 : "",
            s: common_vendor.o(($event) => {
              return onQtyPlus(item);
            }, item.id),
            t: isQtyBusy(item.id) ? 1 : "",
            v: common_vendor.o(() => {
            }, item.id)
          }, {
            m: common_vendor.unref(utils_services_cart.getCartItemStatus)(item) === "off_shelf",
            w: item.id,
            x: !isItemSelectable(item) ? 1 : ""
          });
        }),
        y: useVirtualList.value
      }, useVirtualList.value ? {
        z: bottomSpacerHeight.value + "px"
      } : {}, {
        A: common_vendor.o(onScroll, "56")
      }), {
        s: cartItems.value.length === 0,
        t: searchNoResult.value,
        B: common_vendor.s(contentStyle.value),
        C: cartItems.value.length > 0
      }, cartItems.value.length > 0 ? common_vendor.e({
        D: isAllSelected.value
      }, isAllSelected.value ? {} : {}, {
        E: isAllSelected.value ? 1 : "",
        F: selectableItems.value.length === 0 ? 1 : "",
        G: common_vendor.o(onSelectAllTap, "98"),
        H: selectableItems.value.length === 0 ? 1 : "",
        I: common_vendor.o(onSelectAllTap, "6e"),
        J: !manageMode.value
      }, !manageMode.value ? {
        K: common_vendor.t(totalPriceText.value),
        L: common_vendor.t(selectedCount.value),
        M: !canCheckout.value ? 1 : "",
        N: common_vendor.o(onCheckout, "ae")
      } : {}) : {}, {
        O: actionLoading.value
      }, actionLoading.value ? {
        P: common_vendor.o(() => {
        }, "9a"),
        Q: common_vendor.o(() => {
        }, "64")
      } : {}, {
        R: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        S: `${_ctx.u_s_b_h}px`,
        T: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      });
      return __returned__;
    };
  }
});
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-8039fbf1"]]);
wx.createPage(MiniProgramPage);
