"use strict";
const common_vendor = require("../../../common/vendor.js");
const utils_services_product = require("../../../utils/services/product.js");
const utils_services_cart = require("../../../utils/services/cart.js");
const styles_designTokens = require("../../../styles/design-tokens.js");
if (!Math) {
  UniIcons();
}
const UniIcons = () => "../../../uni_modules/uni-icons/components/uni-icons/uni-icons.js";
const DEFAULT_PLACEHOLDER = "/static/shuijiao.jpg";
const ACTION_DEBOUNCE_MS = 300;
const VIRTUAL_THRESHOLD = 16;
const VIRTUAL_BUFFER = 3;
const SKU_PANEL_LOADING_MS = 200;
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "index",
  setup(__props) {
    const navIconColor = styles_designTokens.DS_ON_SURFACE;
    const deliveryIconColor = styles_designTokens.DS_PRIMARY;
    const indicatorActiveColor = styles_designTokens.DS_ON_SURFACE;
    const serviceIconColor = styles_designTokens.DS_ON_SURFACE_VARIANT;
    const closeIconColor = styles_designTokens.DS_OUTLINE;
    const productId = common_vendor.ref(null);
    const product = common_vendor.ref(null);
    const pageLoading = common_vendor.ref(false);
    const pageError = common_vendor.ref("");
    const actionLoading = common_vendor.ref(false);
    const scrollTop = common_vendor.ref(0);
    const currentSwiperIndex = common_vendor.ref(0);
    const windowWidth = common_vendor.ref(375);
    const safeAreaBottom = common_vendor.ref(0);
    const skuPanelVisible = common_vendor.ref(false);
    const skuPanelLoading = common_vendor.ref(false);
    const skuAction = common_vendor.ref("cart");
    const selectedSpecs = common_vendor.ref(new common_vendor.UTSJSONObject({}));
    let actionDebounceTimer = null;
    let skuPanelLoadingTimer = null;
    const coverImages = common_vendor.computed(() => {
      var _a;
      const images = (_a = product.value) === null || _a === void 0 ? null : _a.cover_images;
      if (Array.isArray(images) && images.length > 0) {
        return images;
      }
      return [DEFAULT_PLACEHOLDER];
    });
    const productTitle = common_vendor.computed(() => {
      if (!product.value)
        return "";
      const brand = product.value.brand_name || "";
      const name = product.value.product_name || "";
      if (brand && name)
        return `${brand} ${name}`;
      return brand || name;
    });
    const shippingHours = common_vendor.computed(() => {
      var _a;
      const hours = Number((_a = product.value) === null || _a === void 0 ? null : _a.shipping_hours);
      return Number.isFinite(hours) && hours > 0 ? hours : 48;
    });
    const servicePhone = common_vendor.computed(() => {
      var _a;
      const phone = (_a = product.value) === null || _a === void 0 ? null : _a.service_phone;
      return phone ? String(phone).trim() : "";
    });
    const displayPriceCents = common_vendor.computed(() => {
      var _a;
      if (selectedSku.value) {
        return selectedSku.value.price;
      }
      return ((_a = product.value) === null || _a === void 0 ? null : _a.min_price) || 0;
    });
    const displayPriceText = common_vendor.computed(() => {
      return formatPrice(displayPriceCents.value);
    });
    const contentBlocks = common_vendor.computed(() => {
      return buildContentBlocks(product.value);
    });
    const useVirtualList = common_vendor.computed(() => {
      return contentBlocks.value.length > VIRTUAL_THRESHOLD;
    });
    const virtualStartIndex = common_vendor.computed(() => {
      if (!useVirtualList.value)
        return 0;
      return Math.max(0, Math.floor(scrollTop.value / styles_designTokens.DS_DETAIL_CONTENT_BLOCK_HEIGHT) - VIRTUAL_BUFFER);
    });
    const virtualEndIndex = common_vendor.computed(() => {
      if (!useVirtualList.value)
        return contentBlocks.value.length;
      const visibleCount = Math.ceil(640 / styles_designTokens.DS_DETAIL_CONTENT_BLOCK_HEIGHT);
      return Math.min(contentBlocks.value.length, virtualStartIndex.value + visibleCount + VIRTUAL_BUFFER * 2);
    });
    const displayBlocks = common_vendor.computed(() => {
      if (!useVirtualList.value) {
        return contentBlocks.value;
      }
      return contentBlocks.value.slice(virtualStartIndex.value, virtualEndIndex.value);
    });
    const topSpacerHeight = common_vendor.computed(() => {
      return virtualStartIndex.value * styles_designTokens.DS_DETAIL_CONTENT_BLOCK_HEIGHT;
    });
    const bottomSpacerHeight = common_vendor.computed(() => {
      if (!useVirtualList.value)
        return 0;
      return (contentBlocks.value.length - virtualEndIndex.value) * styles_designTokens.DS_DETAIL_CONTENT_BLOCK_HEIGHT;
    });
    const specDimensions = common_vendor.computed(() => {
      return buildSpecDimensions(product.value);
    });
    const selectedSku = common_vendor.computed(() => {
      return findSkuBySpecs(product.value, selectedSpecs.value);
    });
    const canConfirmSku = common_vendor.computed(() => {
      if (!selectedSku.value)
        return false;
      return selectedSku.value.stock > 0;
    });
    const skuPanelThumb = common_vendor.computed(() => {
      var _a, _b;
      if ((_b = (_a = selectedSku.value) === null || _a === void 0 ? null : _a.images) === null || _b === void 0 ? null : _b.length) {
        return selectedSku.value.images[0];
      }
      return coverImages.value[0];
    });
    const skuPanelPriceText = common_vendor.computed(() => {
      var _a;
      if (selectedSku.value) {
        return formatPrice(selectedSku.value.price);
      }
      return formatPrice(((_a = product.value) === null || _a === void 0 ? null : _a.min_price) || 0);
    });
    const skuConfirmText = common_vendor.computed(() => {
      return skuAction.value === "buy" ? "确认购买" : "确认加入购物车";
    });
    const actionBarTotalHeight = common_vendor.computed(() => {
      return styles_designTokens.DS_DETAIL_ACTION_BAR_HEIGHT + safeAreaBottom.value;
    });
    const scrollStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingBottom: `${actionBarTotalHeight.value}px`
      });
    });
    const bannerStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        width: "100%",
        height: `${windowWidth.value}px`
      });
    });
    const navStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingTop: `${statusBarHeight.value + 8}px`
      });
    });
    const actionBarStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingBottom: `${safeAreaBottom.value}px`,
        height: `${actionBarTotalHeight.value}px`
      });
    });
    const statusBarHeight = common_vendor.ref(0);
    function readLayoutMetrics() {
      var _a;
      const info = common_vendor.index.getSystemInfoSync();
      windowWidth.value = info.windowWidth || 375;
      statusBarHeight.value = info.statusBarHeight || 0;
      safeAreaBottom.value = ((_a = info.safeAreaInsets) === null || _a === void 0 ? null : _a.bottom) || 0;
    }
    function formatPrice(cents = null) {
      const yuan = (Number(cents) || 0) / 100;
      const fixed = yuan % 1 === 0 ? yuan.toFixed(0) : yuan.toFixed(2);
      const parts = fixed.split(".");
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      return parts.join(".");
    }
    function resolveSpecKeys(detail = null) {
      const fromProduct = Array.isArray(detail === null || detail === void 0 ? null : detail.attribute_keys) ? detail.attribute_keys.filter(Boolean) : [];
      if (fromProduct.length > 0)
        return fromProduct;
      const skus = Array.isArray(detail === null || detail === void 0 ? null : detail.skus) ? detail.skus : [];
      const keys = [];
      const keySet = /* @__PURE__ */ new Set();
      skus.forEach((sku = null) => {
        Object.keys(sku.attributes || new common_vendor.UTSJSONObject({})).forEach((key) => {
          if (!keySet.has(key)) {
            keySet.add(key);
            keys.push(key);
          }
        });
      });
      return keys;
    }
    function buildSpecDimensions(detail = null) {
      if (!detail)
        return [];
      const keys = resolveSpecKeys(detail);
      const skus = Array.isArray(detail.skus) ? detail.skus : [];
      return keys.map((key = null) => {
        const valueSet = /* @__PURE__ */ new Set();
        skus.forEach((sku = null) => {
          var _a;
          const value = (_a = sku.attributes) === null || _a === void 0 ? null : _a[key];
          if (value != null && value !== "") {
            valueSet.add(String(value));
          }
        });
        return new common_vendor.UTSJSONObject({
          key,
          values: Array.from(valueSet).map((value = null) => {
            return new common_vendor.UTSJSONObject({ name: value, value });
          })
        });
      });
    }
    function findSkuBySpecs(detail = null, specs = null) {
      if (!detail)
        return null;
      const keys = resolveSpecKeys(detail);
      const skus = Array.isArray(detail.skus) ? detail.skus : [];
      if (keys.length === 0) {
        return skus.find((sku = null) => {
          return Number(sku.stock) > 0;
        }) || skus[0] || null;
      }
      const allSelected = keys.every((key = null) => {
        const value = specs[key];
        return value != null && value !== "";
      });
      if (!allSelected)
        return null;
      return skus.find((sku = null) => {
        return keys.every((key = null) => {
          var _a;
          return ((_a = sku.attributes) === null || _a === void 0 ? null : _a[key]) === specs[key];
        });
      }) || null;
    }
    function isSpecOptionAvailable(detail = null, selectedSpecs2 = null, specKey = null, specValue = null) {
      const skus = Array.isArray(detail === null || detail === void 0 ? null : detail.skus) ? detail.skus : [];
      const keys = resolveSpecKeys(detail);
      return skus.some((sku = null) => {
        var e_1, _a;
        const attrs = sku.attributes || new common_vendor.UTSJSONObject({});
        if (attrs[specKey] !== specValue)
          return false;
        if (Number(sku.stock) <= 0)
          return false;
        try {
          for (var keys_1 = common_vendor.__values(keys), keys_1_1 = keys_1.next(); !keys_1_1.done; keys_1_1 = keys_1.next()) {
            var key = keys_1_1.value;
            if (key === specKey)
              continue;
            const selected = selectedSpecs2[key];
            if (selected && attrs[key] !== selected)
              return false;
          }
        } catch (e_1_1) {
          e_1 = { error: e_1_1 };
        } finally {
          try {
            if (keys_1_1 && !keys_1_1.done && (_a = keys_1.return))
              _a.call(keys_1);
          } finally {
            if (e_1)
              throw e_1.error;
          }
        }
        return true;
      });
    }
    function sanitizeSelectedSpecs(detail = null, specs = null) {
      const next = new common_vendor.UTSJSONObject(Object.assign({}, specs));
      resolveSpecKeys(detail).forEach((key = null) => {
        const value = next[key];
        if (!value || !isSpecOptionAvailable(detail, next, key, value)) {
          delete next[key];
        }
      });
      return next;
    }
    function mockSelectSku() {
      const detail = product.value;
      if (!detail)
        return null;
      const skus = Array.isArray(detail.skus) ? detail.skus : [];
      const firstAvailable = skus.find((sku = null) => {
        return Number(sku.stock) > 0;
      });
      if (!firstAvailable)
        return null;
      const specs = new common_vendor.UTSJSONObject({});
      resolveSpecKeys(detail).forEach((key = null) => {
        var _a;
        const value = (_a = firstAvailable.attributes) === null || _a === void 0 ? null : _a[key];
        if (value != null && value !== "") {
          specs[key] = String(value);
        }
      });
      selectedSpecs.value = specs;
    }
    function buildContentBlocks(detail = null) {
      if (!detail)
        return [];
      const blocks = [];
      const description = detail.description ? String(detail.description) : "";
      const paragraphs = description.split(/\n+/).map((item) => {
        return item.trim();
      }).filter(Boolean);
      paragraphs.forEach((paragraph, index) => {
        blocks.push({
          key: `text-${index}`,
          type: "text",
          content: paragraph
        });
      });
      const detailImages = Array.isArray(detail.detail_images) ? detail.detail_images : [];
      detailImages.forEach((url = null, index = null) => {
        if (url) {
          blocks.push({
            key: `image-${index}`,
            type: "image",
            content: url
          });
        }
      });
      return blocks;
    }
    function isSpecSelected(key = null, value = null) {
      return selectedSpecs.value[key] === value;
    }
    function isSpecDisabled(key = null, value = null) {
      if (!product.value)
        return true;
      return !isSpecOptionAvailable(product.value, selectedSpecs.value, key, value);
    }
    function onSpecSelect(key = null, value = null) {
      if (isSpecDisabled(key, value))
        return null;
      selectedSpecs.value = sanitizeSelectedSpecs(product.value, new common_vendor.UTSJSONObject(Object.assign(Object.assign({}, selectedSpecs.value), { [key]: value })));
    }
    function onScroll(event = null) {
      var _a;
      scrollTop.value = ((_a = event.detail) === null || _a === void 0 ? null : _a.scrollTop) || 0;
    }
    function onSwiperChange(event = null) {
      var _a;
      currentSwiperIndex.value = ((_a = event.detail) === null || _a === void 0 ? null : _a.current) || 0;
    }
    function onPreviewImage(index = null) {
      common_vendor.index.previewImage({
        current: coverImages.value[index],
        urls: coverImages.value
      });
    }
    function onPreviewDetailImage(url = null) {
      const imageUrls = contentBlocks.value.filter((block) => {
        return block.type === "image";
      }).map((block) => {
        return block.content;
      });
      common_vendor.index.previewImage({
        current: url,
        urls: imageUrls.length > 0 ? imageUrls : [url]
      });
    }
    function onBack() {
      common_vendor.index.navigateBack();
    }
    function onGoCart() {
      common_vendor.index.switchTab({ url: "/pages/cart/index" });
    }
    function onCallService() {
      if (actionLoading.value || !servicePhone.value)
        return null;
      common_vendor.index.makePhoneCall({ phoneNumber: servicePhone.value });
    }
    function runDebouncedAction(fn = null) {
      if (actionDebounceTimer)
        return null;
      fn();
      actionDebounceTimer = setTimeout(() => {
        actionDebounceTimer = null;
      }, ACTION_DEBOUNCE_MS);
    }
    function openSkuPanel(action = null) {
      skuAction.value = action;
      skuPanelVisible.value = true;
      skuPanelLoading.value = true;
      selectedSpecs.value = new common_vendor.UTSJSONObject({});
      if (skuPanelLoadingTimer) {
        clearTimeout(skuPanelLoadingTimer);
      }
      skuPanelLoadingTimer = setTimeout(() => {
        skuPanelLoading.value = false;
        skuPanelLoadingTimer = null;
        mockSelectSku();
      }, SKU_PANEL_LOADING_MS);
    }
    function closeSkuPanel() {
      if (actionLoading.value)
        return null;
      skuPanelVisible.value = false;
      skuPanelLoading.value = false;
      if (skuPanelLoadingTimer) {
        clearTimeout(skuPanelLoadingTimer);
        skuPanelLoadingTimer = null;
      }
    }
    function onAddToCartTap() {
      if (actionLoading.value)
        return null;
      runDebouncedAction(() => {
        return openSkuPanel("cart");
      });
    }
    function onBuyNowTap() {
      if (actionLoading.value)
        return null;
      runDebouncedAction(() => {
        return openSkuPanel("buy");
      });
    }
    function addToCart(selectedSku2 = null, quantity = 1) {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        if (!(selectedSku2 === null || selectedSku2 === void 0 ? null : selectedSku2.id)) {
          throw new Error("请选择商品规格");
        }
        if (Number(selectedSku2.stock) <= 0) {
          throw new Error("所选规格缺货");
        }
        return utils_services_cart.addCartItem(new common_vendor.UTSJSONObject({
          product_id: productId.value,
          sku_id: selectedSku2.id,
          quantity
        }));
      });
    }
    function onSkuConfirm() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        if (!canConfirmSku.value || actionLoading.value) {
          if (!selectedSku.value) {
            common_vendor.index.showToast({ title: "请选择规格", icon: "none" });
          } else if (selectedSku.value.stock <= 0) {
            common_vendor.index.showToast({ title: "所选规格缺货", icon: "none" });
          }
          return Promise.resolve(null);
        }
        actionLoading.value = true;
        try {
          if (skuAction.value === "cart") {
            yield addToCart(selectedSku.value, 1);
            common_vendor.index.showToast({ title: "已加入购物车", icon: "success" });
            closeSkuPanel();
            return Promise.resolve(null);
          }
          const query = [
            `product_id=${productId.value}`,
            `sku_id=${selectedSku.value.id}`,
            `quantity=1`
          ].join("&");
          common_vendor.index.navigateTo({ url: `/pages/cart/confirm/index?${query}` });
          closeSkuPanel();
        } catch (err) {
          common_vendor.index.showToast({
            title: err.message || "操作失败",
            icon: "none"
          });
        } finally {
          actionLoading.value = false;
        }
      });
    }
    function loadProductDetail(id = null) {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        pageLoading.value = true;
        pageError.value = "";
        product.value = null;
        try {
          const data = yield utils_services_product.fetchProductDetail(id);
          product.value = data;
        } catch (err) {
          pageError.value = err.message || "商品加载失败";
          common_vendor.index.showToast({
            title: pageError.value,
            icon: "none"
          });
          setTimeout(() => {
            common_vendor.index.navigateBack();
          }, 1500);
        } finally {
          pageLoading.value = false;
        }
      });
    }
    common_vendor.onLoad((options = null) => {
      readLayoutMetrics();
      const id = (options === null || options === void 0 ? null : options.product_id) || (options === null || options === void 0 ? null : options.id);
      productId.value = Number(id);
      const openSku = options === null || options === void 0 ? null : options.open_sku;
      if (!productId.value) {
        common_vendor.index.showToast({ title: "缺少商品 ID", icon: "none" });
        setTimeout(() => {
          return common_vendor.index.navigateBack();
        }, 1500);
        return null;
      }
      loadProductDetail(productId.value).then(() => {
        if (openSku === "cart") {
          openSkuPanel("cart");
        }
      });
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: pageLoading.value
      }, pageLoading.value ? {} : pageError.value ? {
        c: common_vendor.t(pageError.value)
      } : product.value ? common_vendor.e({
        e: common_vendor.p({
          type: "back",
          size: 20,
          color: common_vendor.unref(navIconColor),
          class: "data-v-68868e63"
        }),
        f: common_vendor.o(onBack, "b3"),
        g: common_vendor.p({
          type: "cart",
          size: 20,
          color: common_vendor.unref(navIconColor),
          class: "data-v-68868e63"
        }),
        h: common_vendor.o(onGoCart, "33"),
        i: common_vendor.s(navStyle.value),
        j: common_vendor.f(coverImages.value, (img, index, i0) => {
          return {
            a: img,
            b: index,
            c: common_vendor.o(($event) => {
              return onPreviewImage(index);
            }, index)
          };
        }),
        k: coverImages.value.length > 1,
        l: common_vendor.unref(indicatorActiveColor),
        m: common_vendor.o(onSwiperChange, "93"),
        n: common_vendor.s(bannerStyle.value),
        o: common_vendor.p({
          type: "shop",
          size: 14,
          color: common_vendor.unref(deliveryIconColor),
          class: "data-v-68868e63"
        }),
        p: common_vendor.t(shippingHours.value),
        q: common_vendor.t(productTitle.value),
        r: common_vendor.t(displayPriceText.value),
        s: useVirtualList.value
      }, useVirtualList.value ? {
        t: topSpacerHeight.value + "px"
      } : {}, {
        v: common_vendor.f(displayBlocks.value, (block, k0, i0) => {
          return common_vendor.e({
            a: block.type === "text"
          }, block.type === "text" ? {
            b: common_vendor.t(block.content)
          } : {
            c: block.content,
            d: common_vendor.o(($event) => {
              return onPreviewDetailImage(block.content);
            }, block.key)
          }, {
            e: block.key
          });
        }),
        w: useVirtualList.value
      }, useVirtualList.value ? {
        x: bottomSpacerHeight.value + "px"
      } : {}, {
        y: contentBlocks.value.length === 0
      }, contentBlocks.value.length === 0 ? {} : {}, {
        z: common_vendor.s(scrollStyle.value),
        A: common_vendor.o(onScroll, "d2"),
        B: servicePhone.value
      }, servicePhone.value ? {
        C: common_vendor.p({
          type: "phone",
          size: 20,
          color: common_vendor.unref(serviceIconColor),
          class: "data-v-68868e63"
        }),
        D: actionLoading.value ? 1 : "",
        E: common_vendor.o(onCallService, "52")
      } : {}, {
        F: actionLoading.value ? 1 : "",
        G: common_vendor.o(onAddToCartTap, "ec"),
        H: actionLoading.value ? 1 : "",
        I: common_vendor.o(onBuyNowTap, "29"),
        J: common_vendor.s(actionBarStyle.value)
      }) : {}, {
        b: pageError.value,
        d: product.value,
        K: skuPanelVisible.value
      }, skuPanelVisible.value ? common_vendor.e({
        L: skuPanelThumb.value,
        M: common_vendor.t(skuPanelPriceText.value),
        N: common_vendor.t(selectedSku.value ? selectedSku.value.stock > 0 ? "有货" : "缺货" : "请选择规格"),
        O: common_vendor.p({
          type: "closeempty",
          size: 18,
          color: common_vendor.unref(closeIconColor),
          class: "data-v-68868e63"
        }),
        P: common_vendor.o(closeSkuPanel, "6f"),
        Q: skuPanelLoading.value
      }, skuPanelLoading.value ? {} : {
        R: common_vendor.f(specDimensions.value, (dimension, k0, i0) => {
          return {
            a: common_vendor.t(dimension.key),
            b: common_vendor.f(dimension.values, (option, k1, i1) => {
              return {
                a: common_vendor.t(option.name),
                b: isSpecSelected(dimension.key, option.value) ? 1 : "",
                c: isSpecDisabled(dimension.key, option.value) ? 1 : "",
                d: option.value,
                e: isSpecSelected(dimension.key, option.value) ? 1 : "",
                f: isSpecDisabled(dimension.key, option.value) ? 1 : "",
                g: common_vendor.o(($event) => {
                  return onSpecSelect(dimension.key, option.value);
                }, option.value)
              };
            }),
            c: dimension.key
          };
        })
      }, {
        S: common_vendor.t(skuConfirmText.value),
        T: !canConfirmSku.value || actionLoading.value ? 1 : "",
        U: common_vendor.o(onSkuConfirm, "17"),
        V: common_vendor.o(() => {
        }, "85"),
        W: common_vendor.o(closeSkuPanel, "fc")
      }) : {}, {
        X: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        Y: `${_ctx.u_s_b_h}px`,
        Z: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      });
      return __returned__;
    };
  }
});
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-68868e63"]]);
wx.createPage(MiniProgramPage);
