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
    const iconDisabledColor = styles_designTokens.DS_OUTLINE;
    const categoryTree = common_vendor.ref([]);
    const expandedCategoryId = common_vendor.ref(null);
    const selectedCategoryId = common_vendor.ref(null);
    const searchKeyword = common_vendor.ref("");
    const sourceProducts = common_vendor.ref([]);
    const page = common_vendor.ref(1);
    const total = common_vendor.ref(0);
    const categoryLoading = common_vendor.ref(false);
    const categoryError = common_vendor.ref("");
    const loading = common_vendor.ref(false);
    const loadingMore = common_vendor.ref(false);
    const loadError = common_vendor.ref("");
    const allLoaded = common_vendor.ref(false);
    const filterPanelOpen = common_vendor.ref(false);
    const appliedFilters = common_vendor.ref(createEmptyFilters());
    const filterDraft = common_vendor.ref(createEmptyFilters());
    let searchDebounceTimer = null;
    const selectedCategory = common_vendor.computed(() => {
      var e_1, _a, e_2, _b;
      const id = selectedCategoryId.value;
      if (id == null)
        return null;
      try {
        for (var _c = common_vendor.__values(categoryTree.value), _d = _c.next(); !_d.done; _d = _c.next()) {
          var level1 = _d.value;
          if (level1.id === id) {
            return level1;
          }
          try {
            for (var _g = (e_2 = void 0, common_vendor.__values(level1.children || [])), _h = _g.next(); !_h.done; _h = _g.next()) {
              var level2 = _h.value;
              if (level2.id === id) {
                return level2;
              }
            }
          } catch (e_2_1) {
            e_2 = { error: e_2_1 };
          } finally {
            try {
              if (_h && !_h.done && (_b = _g.return))
                _b.call(_g);
            } finally {
              if (e_2)
                throw e_2.error;
            }
          }
        }
      } catch (e_1_1) {
        e_1 = { error: e_1_1 };
      } finally {
        try {
          if (_d && !_d.done && (_a = _c.return))
            _a.call(_c);
        } finally {
          if (e_1)
            throw e_1.error;
        }
      }
      return null;
    });
    const isFilterEnabled = common_vendor.computed(() => {
      var _a;
      return ((_a = selectedCategory.value) === null || _a === void 0 ? null : _a.level) === 2;
    });
    const brandOptions = common_vendor.computed(() => {
      const set = /* @__PURE__ */ new Set();
      sourceProducts.value.forEach((item) => {
        if (item.brand_name) {
          set.add(item.brand_name);
        }
      });
      return Array.from(set);
    });
    const specSections = common_vendor.computed(() => {
      var _a;
      const schema = (_a = selectedCategory.value) === null || _a === void 0 ? null : _a.attribute_schema;
      return Array.isArray(schema) ? schema : [];
    });
    const hasActiveFilters = common_vendor.computed(() => {
      if (appliedFilters.value.brands.length > 0) {
        return true;
      }
      return Object.values(appliedFilters.value.specs).some((values = null) => {
        return values.length > 0;
      });
    });
    const filteredProducts = common_vendor.computed(() => {
      return applyClientFilters(sourceProducts.value, appliedFilters.value);
    });
    const groupedProducts = common_vendor.computed(() => {
      const map = /* @__PURE__ */ new Map();
      filteredProducts.value.forEach((item = null) => {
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
    const emptyText = common_vendor.computed(() => {
      if (searchKeyword.value.trim()) {
        return "未找到相关商品";
      }
      if (hasActiveFilters.value) {
        return "暂无符合筛选条件的商品";
      }
      return "该分类暂无商品";
    });
    function createEmptyFilters() {
      return new common_vendor.UTSJSONObject({
        brands: [],
        specs: new common_vendor.UTSJSONObject({})
      });
    }
    function cloneFilters(filters = null) {
      const specs = new common_vendor.UTSJSONObject({});
      Object.keys(filters.specs || new common_vendor.UTSJSONObject({})).forEach((key) => {
        specs[key] = [...filters.specs[key] || []];
      });
      return new common_vendor.UTSJSONObject({
        brands: [...filters.brands || []],
        specs
      });
    }
    function applyClientFilters(list = null, filters = null) {
      return list.filter((product = null) => {
        var e_3, _a;
        if (filters.brands.length > 0 && !filters.brands.includes(product.brand_name)) {
          return false;
        }
        const attrs = product.attributes || new common_vendor.UTSJSONObject({});
        try {
          for (var _b = common_vendor.__values(Object.entries(filters.specs)), _c = _b.next(); !_c.done; _c = _b.next()) {
            var _d = common_vendor.__read(_c.value, 2), key = _d[0], values = _d[1];
            if (values.length > 0 && !values.includes(attrs[key])) {
              return false;
            }
          }
        } catch (e_3_1) {
          e_3 = { error: e_3_1 };
        } finally {
          try {
            if (_c && !_c.done && (_a = _b.return))
              _a.call(_b);
          } finally {
            if (e_3)
              throw e_3.error;
          }
        }
        return true;
      });
    }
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
    function onProductTap(product = null) {
      common_vendor.index.navigateTo({
        url: `/pages/product/detail/index?product_id=${product.id}`
      });
    }
    function initLayout() {
      const info = common_vendor.index.getSystemInfoSync();
      statusBarHeight.value = info.statusBarHeight || 0;
    }
    function clearFilters() {
      appliedFilters.value = createEmptyFilters();
      filterDraft.value = createEmptyFilters();
      filterPanelOpen.value = false;
    }
    function loadCategories() {
      var _a, _b;
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        categoryLoading.value = true;
        categoryError.value = "";
        try {
          const tree = yield utils_services_product.fetchCategoryTree();
          categoryTree.value = tree || [];
          if (categoryTree.value.length > 0) {
            const first = categoryTree.value[0];
            expandedCategoryId.value = first.id;
            const firstChild = (_a = first.children) === null || _a === void 0 ? null : _a[0];
            selectedCategoryId.value = (_b = firstChild === null || firstChild === void 0 ? null : firstChild.id) !== null && _b !== void 0 ? _b : first.id;
            yield resetAndLoadProducts();
          }
        } catch (err) {
          categoryError.value = err.message || "分类加载失败";
          common_vendor.index.showToast({
            title: categoryError.value,
            icon: "none"
          });
        } finally {
          categoryLoading.value = false;
        }
      });
    }
    function fetchProductsPage(pageNum = null, append = null) {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        const params = new common_vendor.UTSJSONObject({
          page: pageNum,
          pageSize: PAGE_SIZE
        });
        if (selectedCategoryId.value != null) {
          params.category_id = selectedCategoryId.value;
        }
        const keyword = searchKeyword.value.trim();
        if (keyword) {
          params.keyword = keyword;
        }
        const data = yield utils_services_product.fetchProductList(params);
        const list = Array.isArray(data === null || data === void 0 ? null : data.list) ? data.list : [];
        total.value = Number(data === null || data === void 0 ? null : data.total) || 0;
        page.value = Number(data === null || data === void 0 ? null : data.page) || pageNum;
        if (append) {
          sourceProducts.value = sourceProducts.value.concat(list);
        } else {
          sourceProducts.value = list;
        }
        allLoaded.value = sourceProducts.value.length >= total.value;
      });
    }
    function resetAndLoadProducts() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        page.value = 1;
        total.value = 0;
        sourceProducts.value = [];
        allLoaded.value = false;
        loadError.value = "";
        loading.value = true;
        try {
          yield fetchProductsPage(1, false);
        } catch (err) {
          loadError.value = err.message || "商品加载失败";
          common_vendor.index.showToast({
            title: loadError.value,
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
    function onLevel1Select(item = null) {
      searchKeyword.value = "";
      clearFilters();
      expandedCategoryId.value = item.id;
      const needReload = selectedCategoryId.value !== item.id;
      selectedCategoryId.value = item.id;
      if (needReload) {
        resetAndLoadProducts();
      }
    }
    function onLevel2Select(item = null) {
      if (selectedCategoryId.value === item.id)
        return null;
      selectedCategoryId.value = item.id;
      searchKeyword.value = "";
      clearFilters();
      resetAndLoadProducts();
    }
    function onSearchInput(e = null) {
      var _a, _b;
      const value = (_b = (_a = e.detail) === null || _a === void 0 ? null : _a.value) !== null && _b !== void 0 ? _b : "";
      searchKeyword.value = value;
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
      }
      clearFilters();
      if (!value.trim()) {
        resetAndLoadProducts();
        return null;
      }
      searchDebounceTimer = setTimeout(() => {
        resetAndLoadProducts();
      }, 400);
    }
    function onSearchConfirm() {
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
      }
      clearFilters();
      resetAndLoadProducts();
    }
    function onFilterTap() {
      if (!isFilterEnabled.value)
        return null;
      filterDraft.value = cloneFilters(appliedFilters.value);
      filterPanelOpen.value = true;
    }
    function closeFilterPanel() {
      filterPanelOpen.value = false;
    }
    function isDraftBrandSelected(brand = null) {
      return filterDraft.value.brands.includes(brand);
    }
    function toggleDraftBrand(brand = null) {
      const brands = [...filterDraft.value.brands];
      const index = brands.indexOf(brand);
      if (index >= 0) {
        brands.splice(index, 1);
      } else {
        brands.push(brand);
      }
      filterDraft.value = Object.assign(Object.assign({}, filterDraft.value), { brands });
    }
    function isDraftSpecSelected(key = null, value = null) {
      return (filterDraft.value.specs[key] || []).includes(value);
    }
    function toggleDraftSpec(key = null, value = null) {
      const specs = new common_vendor.UTSJSONObject(Object.assign({}, filterDraft.value.specs));
      const current = [...specs[key] || []];
      const index = current.indexOf(value);
      if (index >= 0) {
        current.splice(index, 1);
      } else {
        current.push(value);
      }
      specs[key] = current;
      filterDraft.value = Object.assign(Object.assign({}, filterDraft.value), { specs });
    }
    function resetFilterDraft() {
      filterDraft.value = createEmptyFilters();
    }
    function confirmFilter() {
      appliedFilters.value = cloneFilters(filterDraft.value);
      filterPanelOpen.value = false;
    }
    common_vendor.onLoad(() => {
      initLayout();
      loadCategories();
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: statusBarHeight.value + "px",
        b: categoryLoading.value
      }, categoryLoading.value ? {} : categoryError.value ? {
        d: common_vendor.t(categoryError.value)
      } : {
        e: common_vendor.f(categoryTree.value, (level1, k0, i0) => {
          return {
            a: level1.id === selectedCategoryId.value ? 1 : "",
            b: common_vendor.t(level1.name),
            c: level1.id === selectedCategoryId.value ? 1 : "",
            d: level1.id === selectedCategoryId.value ? 1 : "",
            e: common_vendor.o(($event) => {
              return onLevel1Select(level1);
            }, level1.id),
            f: common_vendor.f(level1.children, (child, k1, i1) => {
              return {
                a: child.id === selectedCategoryId.value ? 1 : "",
                b: common_vendor.t(child.name),
                c: child.id === selectedCategoryId.value ? 1 : "",
                d: child.id,
                e: child.id === selectedCategoryId.value ? 1 : "",
                f: common_vendor.o(($event) => {
                  return onLevel2Select(child);
                }, child.id)
              };
            }),
            g: expandedCategoryId.value === level1.id,
            h: level1.id
          };
        })
      }, {
        c: categoryError.value,
        f: common_vendor.p({
          type: "search",
          size: 16,
          color: common_vendor.unref(iconMutedColor),
          class: "search-box__icon data-v-db0b42ae"
        }),
        g: common_vendor.o([($event) => {
          return searchKeyword.value = $event.detail.value;
        }, onSearchInput], "58"),
        h: common_vendor.o(onSearchConfirm, "90"),
        i: searchKeyword.value,
        j: common_vendor.p({
          type: "settings",
          size: 16,
          color: isFilterEnabled.value ? common_vendor.unref(iconMutedColor) : common_vendor.unref(iconDisabledColor),
          class: "data-v-db0b42ae"
        }),
        k: !isFilterEnabled.value ? 1 : "",
        l: common_vendor.o(onFilterTap, "be"),
        m: filterPanelOpen.value
      }, filterPanelOpen.value ? {
        n: common_vendor.o(closeFilterPanel, "64")
      } : {}, {
        o: filterPanelOpen.value
      }, filterPanelOpen.value ? {
        p: common_vendor.f(brandOptions.value, (brand, k0, i0) => {
          return {
            a: common_vendor.t(brand),
            b: isDraftBrandSelected(brand) ? 1 : "",
            c: brand,
            d: isDraftBrandSelected(brand) ? 1 : "",
            e: common_vendor.o(($event) => {
              return toggleDraftBrand(brand);
            }, brand)
          };
        }),
        q: common_vendor.f(specSections.value, (spec, k0, i0) => {
          return {
            a: common_vendor.t(spec.key),
            b: common_vendor.f(spec.values, (value, k1, i1) => {
              return {
                a: common_vendor.t(value),
                b: isDraftSpecSelected(spec.key, value) ? 1 : "",
                c: value,
                d: isDraftSpecSelected(spec.key, value) ? 1 : "",
                e: common_vendor.o(($event) => {
                  return toggleDraftSpec(spec.key, value);
                }, value)
              };
            }),
            c: spec.key
          };
        }),
        r: common_vendor.o(resetFilterDraft, "84"),
        s: common_vendor.o(confirmFilter, "79")
      } : {}, {
        t: loading.value && sourceProducts.value.length === 0
      }, loading.value && sourceProducts.value.length === 0 ? {} : loadError.value ? {
        w: common_vendor.t(loadError.value)
      } : !loading.value && filteredProducts.value.length === 0 ? {
        y: common_vendor.t(emptyText.value)
      } : {
        z: common_vendor.f(groupedProducts.value, (group, k0, i0) => {
          return {
            a: common_vendor.t(group.brand_name),
            b: common_vendor.f(group.items, (product, k1, i1) => {
              return {
                a: productImage(product),
                b: common_vendor.t(productTitle(product)),
                c: common_vendor.t(formatPrice(product.min_price)),
                d: product.id,
                e: common_vendor.o(($event) => {
                  return onProductTap(product);
                }, product.id)
              };
            }),
            c: group.brand_name
          };
        })
      }, {
        v: loadError.value,
        x: !loading.value && filteredProducts.value.length === 0,
        A: filteredProducts.value.length > 0
      }, filteredProducts.value.length > 0 ? common_vendor.e({
        B: loadingMore.value
      }, loadingMore.value ? {} : allLoaded.value ? {} : {}, {
        C: allLoaded.value
      }) : {}, {
        D: common_vendor.o(loadMore, "73"),
        E: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        F: `${_ctx.u_s_b_h}px`,
        G: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      });
      return __returned__;
    };
  }
});
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-db0b42ae"]]);
wx.createPage(MiniProgramPage);
