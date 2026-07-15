"use strict";
const common_vendor = require("../common/vendor.js");
const utils_services_order = require("../utils/services/order.js");
const utils_region = require("../utils/region.js");
const styles_designTokens = require("../styles/design-tokens.js");
if (!Math) {
  UniIcons();
}
const UniIcons = () => "../uni_modules/uni-icons/components/uni-icons/uni-icons.js";
const PANEL_HEIGHT_RATIO = 0.88;
const FOOTER_BTN_HEIGHT = 48;
const _sfc_main = /* @__PURE__ */ common_vendor.defineComponent({
  __name: "address-edit-popup",
  props: {
    /** 是否显示弹窗 */
    visible: {
      type: Boolean,
      default: false
    },
    /**
     * 编辑时传入已有地址；为空则为新增
     * { id?, name, phone, province, city, district, detail, is_default }
     */
    address: {
      type: Object,
      default: null
    }
  },
  emits: ["update:visible", "close", "saved"],
  setup(__props, _a) {
    var __expose = _a.expose, __emit = _a.emit;
    const PHONE_REG = /^\d{11}$/;
    const props = __props;
    const emit = __emit;
    const primaryColor = styles_designTokens.DS_PRIMARY;
    const mutedColor = styles_designTokens.DS_OUTLINE;
    const innerVisible = common_vendor.ref(false);
    const saving = common_vendor.ref(false);
    const scrollIntoView = common_vendor.ref("");
    const keyboardHeight = common_vendor.ref(0);
    const safeAreaBottom = common_vendor.ref(0);
    const windowHeight = common_vendor.ref(667);
    const regionPickerVisible = common_vendor.ref(false);
    const provinceList = common_vendor.ref(utils_region.getProvinces());
    const cityList = common_vendor.ref([]);
    const districtList = common_vendor.ref([]);
    const pickerIndexes = common_vendor.ref([0, 0, 0]);
    const form = common_vendor.reactive(new common_vendor.UTSJSONObject({
      name: "",
      phone: "",
      province: "",
      city: "",
      district: "",
      detail: "",
      is_default: false
    }));
    const editId = common_vendor.ref(null);
    const isEdit = common_vendor.computed(() => {
      return editId.value != null;
    });
    const regionText = common_vendor.computed(() => {
      const parts = [form.province, form.city, form.district].filter(Boolean);
      return parts.join(" ");
    });
    const panelStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        height: `${Math.round(windowHeight.value * PANEL_HEIGHT_RATIO)}px`,
        paddingBottom: `${keyboardHeight.value}px`
      });
    });
    const footerStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        paddingBottom: `${Math.max(safeAreaBottom.value, 8)}px`
      });
    });
    const scrollSpacerStyle = common_vendor.computed(() => {
      return new common_vendor.UTSJSONObject({
        height: `${FOOTER_BTN_HEIGHT + Math.max(safeAreaBottom.value, 8) + 16}px`
      });
    });
    function readSafeArea() {
      var _a2;
      try {
        const info = common_vendor.index.getSystemInfoSync();
        safeAreaBottom.value = ((_a2 = info.safeAreaInsets) === null || _a2 === void 0 ? null : _a2.bottom) || 0;
        windowHeight.value = info.windowHeight || info.screenHeight || 667;
      } catch (_b) {
        safeAreaBottom.value = 0;
      }
    }
    function resetForm() {
      form.name = "";
      form.phone = "";
      form.province = "";
      form.city = "";
      form.district = "";
      form.detail = "";
      form.is_default = false;
      editId.value = null;
      scrollIntoView.value = "";
    }
    function fillForm(address = null) {
      resetForm();
      if (!address)
        return null;
      if (address.id != null) {
        editId.value = Number(address.id);
      }
      form.name = address.name || "";
      const phone = String(address.phone || "");
      form.phone = phone.includes("*") ? "" : phone;
      form.province = address.province || "";
      form.city = address.city || "";
      form.district = address.district || "";
      form.detail = address.detail || "";
      form.is_default = Boolean(address.is_default);
    }
    function syncPickerColumns(indexes = null) {
      const resolved = utils_region.resolveRegionByIndexes(indexes);
      provinceList.value = resolved.provinceList;
      cityList.value = resolved.cityList;
      districtList.value = resolved.districtList;
      pickerIndexes.value = resolved.indexes;
      return resolved;
    }
    function openRegionPicker() {
      common_vendor.index.hideKeyboard();
      const base = form.province ? utils_region.resolveRegionIndexes(new common_vendor.UTSJSONObject({
        province: form.province,
        city: form.city,
        district: form.district
      })) : utils_region.resolveRegionByIndexes([0, 0, 0]);
      syncPickerColumns(base.indexes);
      regionPickerVisible.value = true;
    }
    function closeRegionPicker() {
      regionPickerVisible.value = false;
    }
    function onPickerChange(e = null) {
      var _a2;
      const next = (((_a2 = e.detail) === null || _a2 === void 0 ? null : _a2.value) || [0, 0, 0]).map((n = null) => {
        return Number(n) || 0;
      });
      const prev = pickerIndexes.value;
      let p = next[0];
      let c = next[1];
      let d = next[2];
      if (p !== prev[0]) {
        c = 0;
        d = 0;
      } else if (c !== prev[1]) {
        d = 0;
      }
      syncPickerColumns([p, c, d]);
    }
    function confirmRegion() {
      const resolved = utils_region.resolveRegionByIndexes(pickerIndexes.value);
      form.province = resolved.province;
      form.city = resolved.city;
      form.district = resolved.district;
      closeRegionPicker();
    }
    function onMaskTap() {
      if (regionPickerVisible.value) {
        closeRegionPicker();
        return null;
      }
      close();
    }
    function close() {
      common_vendor.index.hideKeyboard();
      regionPickerVisible.value = false;
      keyboardHeight.value = 0;
      innerVisible.value = false;
      emit("update:visible", false);
      emit("close");
    }
    function onDefaultChange(e = null) {
      var _a2;
      form.is_default = Boolean((_a2 = e.detail) === null || _a2 === void 0 ? null : _a2.value);
    }
    function onDetailInput(e = null) {
      var _a2, _b;
      form.detail = (_b = (_a2 = e.detail) === null || _a2 === void 0 ? null : _a2.value) !== null && _b !== void 0 ? _b : "";
    }
    function onNameInput(e = null) {
      var _a2, _b;
      form.name = (_b = (_a2 = e.detail) === null || _a2 === void 0 ? null : _a2.value) !== null && _b !== void 0 ? _b : "";
    }
    function onPhoneInput(e = null) {
      var _a2, _b;
      const raw = String((_b = (_a2 = e.detail) === null || _a2 === void 0 ? null : _a2.value) !== null && _b !== void 0 ? _b : "").replace(/\D/g, "").slice(0, 11);
      form.phone = raw;
    }
    function onCountryCodeTap() {
      common_vendor.index.showToast({ title: "暂仅支持 +86", icon: "none" });
    }
    function onFieldFocus(fieldId = null) {
      scrollIntoView.value = "";
      setTimeout(() => {
        scrollIntoView.value = fieldId;
      }, 50);
    }
    function validateForm() {
      if (!form.province || !form.city || !form.district) {
        common_vendor.index.showToast({ title: "请选择所在地区", icon: "none" });
        return false;
      }
      if (!String(form.detail || "").trim()) {
        common_vendor.index.showToast({ title: "请填写详细地址", icon: "none" });
        return false;
      }
      if (!String(form.name || "").trim()) {
        common_vendor.index.showToast({ title: "请填写收货人名字", icon: "none" });
        return false;
      }
      const phone = String(form.phone || "").trim();
      if (!phone) {
        common_vendor.index.showToast({
          title: isEdit.value ? "请重新填写手机号" : "请填写手机号",
          icon: "none"
        });
        return false;
      }
      if (!PHONE_REG.test(phone)) {
        common_vendor.index.showToast({ title: "手机号格式不正确", icon: "none" });
        return false;
      }
      return true;
    }
    function buildPayload() {
      return new common_vendor.UTSJSONObject({
        name: String(form.name || "").trim(),
        phone: String(form.phone || "").trim(),
        province: String(form.province || "").trim(),
        city: String(form.city || "").trim(),
        district: String(form.district || "").trim(),
        detail: String(form.detail || "").trim(),
        is_default: Boolean(form.is_default)
      });
    }
    function onSave() {
      return common_vendor.__awaiter(this, void 0, void 0, function* () {
        if (saving.value)
          return Promise.resolve(null);
        if (!validateForm())
          return Promise.resolve(null);
        const payload = buildPayload();
        saving.value = true;
        try {
          let result = null;
          if (isEdit.value) {
            result = yield utils_services_order.updateAddress(editId.value, payload);
            emit("saved", new common_vendor.UTSJSONObject({
              mode: "edit",
              id: editId.value,
              address: result,
              form: payload
            }));
          } else {
            result = yield utils_services_order.createAddress(payload);
            emit("saved", new common_vendor.UTSJSONObject({ mode: "create", address: result, form: payload }));
          }
          common_vendor.index.showToast({ title: "保存成功", icon: "success" });
          close();
        } catch (err) {
          common_vendor.index.showToast({
            title: (err === null || err === void 0 ? null : err.message) || "保存失败",
            icon: "none"
          });
        } finally {
          saving.value = false;
        }
      });
    }
    function onKeyboardHeightChange(res = null) {
      keyboardHeight.value = Math.max(0, Number(res === null || res === void 0 ? null : res.height) || 0);
    }
    common_vendor.watch(() => {
      return props.visible;
    }, (visible) => {
      if (visible) {
        readSafeArea();
        fillForm(props.address);
        if (form.province) {
          cityList.value = utils_region.getCities(form.province);
          districtList.value = utils_region.getDistricts(form.province, form.city);
        } else {
          const boot = utils_region.resolveRegionByIndexes([0, 0, 0]);
          cityList.value = boot.cityList;
          districtList.value = boot.districtList;
        }
        innerVisible.value = true;
        try {
          common_vendor.index.onKeyboardHeightChange(onKeyboardHeightChange);
        } catch (_a2) {
        }
      } else if (innerVisible.value) {
        common_vendor.index.hideKeyboard();
        regionPickerVisible.value = false;
        keyboardHeight.value = 0;
        innerVisible.value = false;
        try {
          common_vendor.index.offKeyboardHeightChange(onKeyboardHeightChange);
        } catch (_b) {
        }
      }
    }, { immediate: true });
    __expose({
      open(address = null) {
        fillForm(address);
        emit("update:visible", true);
      },
      close
    });
    return (_ctx, _cache) => {
      "raw js";
      const __returned__ = common_vendor.e({
        a: innerVisible.value
      }, innerVisible.value ? common_vendor.e({
        b: common_vendor.t(regionText.value || "请选择"),
        c: !regionText.value ? 1 : "",
        d: common_vendor.p({
          type: "bottom",
          size: 14,
          color: common_vendor.unref(mutedColor),
          class: "data-v-f0238962"
        }),
        e: form.is_default,
        f: common_vendor.unref(primaryColor),
        g: common_vendor.o(onDefaultChange, "1c"),
        h: common_vendor.o(() => {
        }, "42"),
        i: common_vendor.o(openRegionPicker, "ab"),
        j: form.detail,
        k: common_vendor.o(($event) => {
          return onFieldFocus("addr-field-detail");
        }, "17"),
        l: common_vendor.o(onDetailInput, "b9"),
        m: common_vendor.sei("addr-field-detail", "view"),
        n: form.name,
        o: common_vendor.o(($event) => {
          return onFieldFocus("addr-field-name");
        }, "c7"),
        p: common_vendor.o(onNameInput, "28"),
        q: common_vendor.sei("addr-field-name", "view"),
        r: common_vendor.p({
          type: "bottom",
          size: 12,
          color: common_vendor.unref(mutedColor),
          class: "data-v-f0238962"
        }),
        s: common_vendor.o(onCountryCodeTap, "34"),
        t: form.phone,
        v: common_vendor.o(($event) => {
          return onFieldFocus("addr-field-phone");
        }, "76"),
        w: common_vendor.o(onPhoneInput, "c5"),
        x: common_vendor.sei("addr-field-phone", "view"),
        y: common_vendor.s(scrollSpacerStyle.value),
        z: scrollIntoView.value,
        A: common_vendor.t(saving.value ? "保存中..." : "保存地址"),
        B: saving.value ? 1 : "",
        C: common_vendor.o(onSave, "0c"),
        D: common_vendor.s(footerStyle.value),
        E: common_vendor.s(panelStyle.value),
        F: common_vendor.o(() => {
        }, "ff"),
        G: regionPickerVisible.value
      }, regionPickerVisible.value ? {
        H: common_vendor.o(closeRegionPicker, "7c"),
        I: common_vendor.o(confirmRegion, "72"),
        J: common_vendor.f(provinceList.value, (item, index, i0) => {
          return {
            a: common_vendor.t(item),
            b: `p-${index}`
          };
        }),
        K: common_vendor.f(cityList.value, (item, index, i0) => {
          return {
            a: common_vendor.t(item),
            b: `c-${index}`
          };
        }),
        L: common_vendor.f(districtList.value, (item, index, i0) => {
          return {
            a: common_vendor.t(item),
            b: `d-${index}`
          };
        }),
        M: pickerIndexes.value,
        N: common_vendor.o(onPickerChange, "9b"),
        O: common_vendor.o(() => {
        }, "ed"),
        P: common_vendor.o(closeRegionPicker, "d9"),
        Q: common_vendor.o(() => {
        }, "00")
      } : {}, {
        R: common_vendor.sei(common_vendor.gei(_ctx, ""), "view"),
        S: common_vendor.o(onMaskTap, "ef"),
        T: common_vendor.o(() => {
        }, "8a"),
        U: `${_ctx.u_s_b_h}px`,
        V: common_vendor.pvhc(_ctx.$scope.data.virtualHostClass)
      }) : {});
      return __returned__;
    };
  }
});
const Component = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-f0238962"]]);
wx.createComponent(Component);
