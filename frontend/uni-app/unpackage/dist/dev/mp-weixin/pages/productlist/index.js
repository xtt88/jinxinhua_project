"use strict";
const common_vendor = require("../../common/vendor.js");
const utils_services_product = require("../../utils/services/product.js");
const styles_designTokens = require("../../styles/design-tokens.js");
if (!Math) {
  UniIcons();
}
const UniIcons = () => "../../uni_modules/uni-icons/components/uni-icons/uni-icons.js";
const PAGE_SIZE = 20;
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "index",
  setup(__props) {
    const statusBarHeight = common_vendor.ref(0);
    const iconMutedColor = styles_designTokens.DS_OUTLINE;
    const categoryTree = common_vendor.ref([]);
    const selectedCategoryId = common_vendor.ref(null);
    const selectedSubCategoryId = common_vendor.ref(null);
    const products = common_vendor.ref([]);
    const page = common_vendor.ref(1);
    const total = common_vendor.ref(0);
    const categoryLoading = common_vendor.ref(false);
    const loading = common_vendor.ref(false);
    const loadingMore = common_vendor.ref(false);
    const allLoaded = common_vendor.ref(false);
    const subCategories = common_vendor.computed(() => {
      const node = common_vendor.UTS.arrayFind(categoryTree.value, (item) => {
        return item.id === selectedCategoryId.value;
      });
      return (node === null || node === void 0 ? null : node.children) || [];
    });
    const brandNavTrackStyle = common_vendor.computed(() => {
      const count = subCategories.value.length + 1;
      if (count <= 0)
        return new common_vendor.UTSJSONObject({});
      try {
        const info = common_vendor.index.getSystemInfoSync();
        const sidebarPx = 160 / 750 * info.windowWidth;
        const mainWidth = info.windowWidth - sidebarPx;
        const padding = 24;
        const gapPx = 16 / 750 * info.windowWidth;
        const chipPx = 72;
        const trackWidth = padding + count * chipPx + Math.max(0, count - 1) * gapPx;
        if (trackWidth <= mainWidth) {
          return new common_vendor.UTSJSONObject({ width: `${mainWidth}px` });
        }
        return new common_vendor.UTSJSONObject({ width: `${trackWidth}px` });
      } catch (_a) {
        return new common_vendor.UTSJSONObject({});
      }
    });
    const groupedProducts = common_vendor.computed(() => {
      const map = /* @__PURE__ */ new Map();
      products.value.forEach((item) => {
        const brand = item.brand_name || "其他";
        if (!map.has(brand)) {
          map.set(brand, []);
        }
        common_vendor.UTS.mapGet(map, brand).push(item);
      });
      return Array.from(map.entries()).map((_a) => {
        var _b = common_vendor.__read(_a, 2), brand_name = _b[0], items = _b[1];
        return new common_vendor.UTSJSONObject({
          brand_name,
          items
        });
      });
    });
    function formatPrice(cents = null) {
      const yuan = (Number(cents) || 0) / 100;
      const fixed = yuan % 1 === 0 ? yuan.toFixed(0) : yuan.toFixed(2);
      const parts = fixed.split(".");
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      return parts.join(".");
    }
    function productImage(product = null) {
      const images = product.main_images;
      if (Array.isArray(images) && images.length > 0) {
        return images[0];
      }
      return "";
    }
    function productTitle(product = null) {
      const brand = product.brand_name || "";
      const name = product.product_name || "";
      if (brand && name) {
        return `${brand} ${name}`;
      }
      return brand || name;
    }
    function initLayout() {
      const info = common_vendor.index.getSystemInfoSync();
      statusBarHeight.value = info.statusBarHeight || 0;
    }
    function resolveCategoryId() {
      if (selectedSubCategoryId.value != null) {
        return selectedSubCategoryId.value;
      }
      const children = subCategories.value;
      if (children.length > 0) {
        return void 0;
      }
      return selectedCategoryId.value;
    }
    function resetSubCategorySelection() {
      const children = subCategories.value;
      selectedSubCategoryId.value = children.length > 0 ? children[0].id : null;
    }
    function loadCategories() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        categoryLoading.value = true;
        try {
          const tree = yield utils_services_product.fetchCategoryTree();
          categoryTree.value = tree || [];
          if (categoryTree.value.length > 0) {
            selectedCategoryId.value = categoryTree.value[0].id;
            resetSubCategorySelection();
            yield resetAndLoadProducts();
          }
        } catch (err) {
          common_vendor.index.showToast({
            title: err.message || "分类加载失败",
            icon: "none"
          });
        } finally {
          categoryLoading.value = false;
        }
      });
    }
    function fetchProductsPage(pageNum = null, append = null) {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        const categoryId = resolveCategoryId();
        const params = new common_vendor.UTSJSONObject({
          page: pageNum,
          pageSize: PAGE_SIZE
        });
        if (categoryId != null) {
          params.category_id = categoryId;
        }
        const data = yield utils_services_product.fetchProductList(params);
        const list = data.list || [];
        total.value = data.total || 0;
        page.value = data.page || pageNum;
        if (append) {
          products.value = products.value.concat(list);
        } else {
          products.value = list;
        }
        allLoaded.value = products.value.length >= total.value;
      });
    }
    function resetAndLoadProducts() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        page.value = 1;
        total.value = 0;
        products.value = [];
        allLoaded.value = false;
        loading.value = true;
        try {
          yield fetchProductsPage(1, false);
        } catch (err) {
          common_vendor.index.showToast({
            title: err.message || "商品加载失败",
            icon: "none"
          });
        } finally {
          loading.value = false;
        }
      });
    }
    function loadMore() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        if (loading.value || loadingMore.value || allLoaded.value)
          return Promise.resolve(null);
        loadingMore.value = true;
        try {
          yield fetchProductsPage(page.value + 1, true);
        } catch (err) {
          common_vendor.index.showToast({
            title: err.message || "加载失败",
            icon: "none"
          });
        } finally {
          loadingMore.value = false;
        }
      });
    }
    function onCategorySelect(item = null) {
      if (selectedCategoryId.value === item.id)
        return null;
      selectedCategoryId.value = item.id;
      resetSubCategorySelection();
      resetAndLoadProducts();
    }
    function onSubCategorySelect(subId = null) {
      if (selectedSubCategoryId.value === subId)
        return null;
      selectedSubCategoryId.value = subId;
      resetAndLoadProducts();
    }
    function onSearchTap() {
      common_vendor.index.showToast({ title: "搜索功能开发中", icon: "none" });
    }
    common_vendor.onLoad(() => {
      initLayout();
      loadCategories();
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: common_vendor.p({
          type: "search",
          size: 20,
          color: common_vendor.unref(iconMutedColor),
          class: "data-v-db0b42ae"
        }),
        b: common_vendor.o(onSearchTap, "6b"),
        c: statusBarHeight.value + "px",
        d: categoryLoading.value
      }, categoryLoading.value ? {} : {
        e: common_vendor.f(categoryTree.value, (item, k0, i0) => {
          return {
            a: item.id === selectedCategoryId.value ? 1 : "",
            b: common_vendor.t(item.name),
            c: item.id === selectedCategoryId.value ? 1 : "",
            d: item.id,
            e: item.id === selectedCategoryId.value ? 1 : "",
            f: common_vendor.o(($event) => {
              return onCategorySelect(item);
            }, item.id)
          };
        })
      }, {
        f: subCategories.value.length > 0
      }, subCategories.value.length > 0 ? {
        g: selectedSubCategoryId.value === null ? 1 : "",
        h: selectedSubCategoryId.value === null ? 1 : "",
        i: common_vendor.o(($event) => {
          return onSubCategorySelect(null);
        }, "d4"),
        j: common_vendor.f(subCategories.value, (sub, k0, i0) => {
          return {
            a: common_vendor.t(sub.name),
            b: selectedSubCategoryId.value === sub.id ? 1 : "",
            c: sub.id,
            d: selectedSubCategoryId.value === sub.id ? 1 : "",
            e: common_vendor.o(($event) => {
              return onSubCategorySelect(sub.id);
            }, sub.id)
          };
        }),
        k: common_vendor.s(brandNavTrackStyle.value)
      } : {}, {
        l: loading.value && products.value.length === 0
      }, loading.value && products.value.length === 0 ? {} : !loading.value && products.value.length === 0 ? {} : {
        n: common_vendor.f(groupedProducts.value, (group, k0, i0) => {
          return {
            a: common_vendor.t(group.brand_name),
            b: common_vendor.f(group.items, (product, k1, i1) => {
              return {
                a: productImage(product),
                b: common_vendor.t(productTitle(product)),
                c: common_vendor.t(formatPrice(product.min_price)),
                d: product.id
              };
            }),
            c: group.brand_name
          };
        })
      }, {
        m: !loading.value && products.value.length === 0,
        o: products.value.length > 0
      }, products.value.length > 0 ? common_vendor.e({
        p: loadingMore.value
      }, loadingMore.value ? {} : allLoaded.value ? {} : {}, {
        q: allLoaded.value
      }) : {}, {
        r: common_vendor.o(loadMore, "8c"),
        s: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        t: `${_ctx.u_s_b_h}px`,
        v: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      });
      return __returned__;
    };
  }
});
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-db0b42ae"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/productlist/index.js.map
