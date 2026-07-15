<template>
  <view
    v-if="innerVisible"
    class="addr-edit-mask"
    @tap="onMaskTap"
    @touchmove.stop.prevent
  >
    <view
      class="addr-edit-panel"
      :style="panelStyle"
      @tap.stop
    >
      <!-- 中间可滚动表单 -->
      <scroll-view
        class="addr-edit-scroll"
        scroll-y
        :enhanced="true"
        :show-scrollbar="false"
        :scroll-into-view="scrollIntoView"
      >
        <view class="addr-edit-form addr-edit-form--padded">
          <!-- 所在地区 + 默认地址 -->
          <view class="addr-edit-row addr-edit-row--region" @tap="openRegionPicker">
            <view class="addr-edit-row__label-wrap">
              <text class="addr-edit-required">*</text>
              <text class="addr-edit-label">所在地区</text>
            </view>
            <view class="addr-edit-row__main">
              <text
                class="addr-edit-row__value"
                :class="{ 'addr-edit-row__value--placeholder': !regionText }"
              >
                {{ regionText || "请选择" }}
              </text>
              <uni-icons type="bottom" :size="14" :color="mutedColor" />
            </view>
            <view class="addr-edit-default" @tap.stop>
              <text class="addr-edit-default__text">默认地址</text>
              <switch
                class="addr-edit-default__switch"
                :checked="form.is_default"
                :color="primaryColor"
                @change="onDefaultChange"
              />
            </view>
          </view>

          <view class="addr-edit-gap" />

          <!-- 详细地址 -->
          <view id="addr-field-detail" class="addr-edit-block">
            <view class="addr-edit-row addr-edit-row--block-head">
              <view class="addr-edit-row__label-wrap">
                <text class="addr-edit-required">*</text>
                <text class="addr-edit-label addr-edit-label--wide">详细地址与门牌号</text>
              </view>
            </view>
            <textarea
              class="addr-edit-textarea"
              :value="form.detail"
              placeholder="街道、小区、楼栋号等"
              placeholder-class="addr-edit-placeholder"
              maxlength="120"
              auto-height
              :adjust-position="false"
              :cursor-spacing="80"
              @focus="onFieldFocus('addr-field-detail')"
              @input="onDetailInput"
            />
          </view>

          <view class="addr-edit-gap" />

          <!-- 收货人 -->
          <view id="addr-field-name" class="addr-edit-row">
            <view class="addr-edit-row__label-wrap">
              <text class="addr-edit-required">*</text>
              <text class="addr-edit-label">收货人名字</text>
            </view>
            <input
              class="addr-edit-input"
              type="text"
              :value="form.name"
              placeholder="请输入姓名"
              placeholder-class="addr-edit-placeholder"
              maxlength="20"
              :adjust-position="false"
              :cursor-spacing="80"
              @focus="onFieldFocus('addr-field-name')"
              @input="onNameInput"
            />
          </view>

          <view class="addr-edit-divider" />

          <!-- 手机号 -->
          <view id="addr-field-phone" class="addr-edit-row addr-edit-row--phone">
            <view class="addr-edit-cc" @tap="onCountryCodeTap">
              <text class="addr-edit-cc__text">+86</text>
              <uni-icons type="bottom" :size="12" :color="mutedColor" />
            </view>
            <view class="addr-edit-row__label-wrap addr-edit-row__label-wrap--phone">
              <text class="addr-edit-required">*</text>
              <text class="addr-edit-label">手机号</text>
            </view>
            <input
              class="addr-edit-input"
              type="number"
              :value="form.phone"
              placeholder="请输入手机号"
              placeholder-class="addr-edit-placeholder"
              maxlength="11"
              :adjust-position="false"
              :cursor-spacing="80"
              @focus="onFieldFocus('addr-field-phone')"
              @input="onPhoneInput"
            />
          </view>
        </view>

        <view class="addr-edit-scroll-spacer" :style="scrollSpacerStyle" />
      </scroll-view>

      <!-- 底部固定保存按钮 -->
      <view class="addr-edit-footer" :style="footerStyle">
        <view
          class="addr-edit-save"
          :class="{ 'addr-edit-save--disabled': saving }"
          @tap="onSave"
        >
          <text class="addr-edit-save__text">
            {{ saving ? "保存中..." : "保存地址" }}
          </text>
        </view>
      </view>
    </view>

    <!-- 省市区三级联动 -->
    <view
      v-if="regionPickerVisible"
      class="addr-region-mask"
      @tap="closeRegionPicker"
      @touchmove.stop.prevent
    >
      <view class="addr-region-sheet" @tap.stop>
        <view class="addr-region-sheet__header">
          <text class="addr-region-sheet__cancel" @tap="closeRegionPicker">取消</text>
          <text class="addr-region-sheet__title">选择所在地区</text>
          <text class="addr-region-sheet__confirm" @tap="confirmRegion">确定</text>
        </view>
        <picker-view
          class="addr-region-picker"
          :value="pickerIndexes"
          @change="onPickerChange"
        >
          <picker-view-column>
            <view
              v-for="(item, index) in provinceList"
              :key="`p-${index}`"
              class="addr-region-picker__item"
            >
              <text class="addr-region-picker__text">{{ item }}</text>
            </view>
          </picker-view-column>
          <picker-view-column>
            <view
              v-for="(item, index) in cityList"
              :key="`c-${index}`"
              class="addr-region-picker__item"
            >
              <text class="addr-region-picker__text">{{ item }}</text>
            </view>
          </picker-view-column>
          <picker-view-column>
            <view
              v-for="(item, index) in districtList"
              :key="`d-${index}`"
              class="addr-region-picker__item"
            >
              <text class="addr-region-picker__text">{{ item }}</text>
            </view>
          </picker-view-column>
        </picker-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import UniIcons from "@/uni_modules/uni-icons/components/uni-icons/uni-icons.vue";
import { createAddress, updateAddress } from "@/api/order.js";
import {
  getCities,
  getDistricts,
  getProvinces,
  resolveRegionByIndexes,
  resolveRegionIndexes,
} from "@/utils/region.js";
import {
  DS_OUTLINE,
  DS_PRIMARY,
} from "@/styles/design-tokens.js";

const PHONE_REG = /^\d{11}$/;
const PANEL_HEIGHT_RATIO = 0.88;
const FOOTER_BTN_HEIGHT = 48;

const props = defineProps({
  /** 是否显示弹窗 */
  visible: {
    type: Boolean,
    default: false,
  },
  /**
   * 编辑时传入已有地址；为空则为新增
   * { id?, name, phone, province, city, district, detail, is_default }
   */
  address: {
    type: Object,
    default: null,
  },
});

const emit = defineEmits(["update:visible", "close", "saved"]);

const primaryColor = DS_PRIMARY;
const mutedColor = DS_OUTLINE;

const innerVisible = ref(false);
const saving = ref(false);
const scrollIntoView = ref("");
const keyboardHeight = ref(0);
const safeAreaBottom = ref(0);
const windowHeight = ref(667);

const regionPickerVisible = ref(false);
const provinceList = ref(getProvinces());
const cityList = ref([]);
const districtList = ref([]);
const pickerIndexes = ref([0, 0, 0]);

const form = reactive({
  name: "",
  phone: "",
  province: "",
  city: "",
  district: "",
  detail: "",
  is_default: false,
});

const editId = ref(null);

const isEdit = computed(() => editId.value != null);

const regionText = computed(() => {
  const parts = [form.province, form.city, form.district].filter(Boolean);
  return parts.join(" ");
});

const panelStyle = computed(() => ({
  height: `${Math.round(windowHeight.value * PANEL_HEIGHT_RATIO)}px`,
  paddingBottom: `${keyboardHeight.value}px`,
}));

const footerStyle = computed(() => ({
  paddingBottom: `${Math.max(safeAreaBottom.value, 8)}px`,
}));

const scrollSpacerStyle = computed(() => ({
  height: `${FOOTER_BTN_HEIGHT + Math.max(safeAreaBottom.value, 8) + 16}px`,
}));

function readSafeArea() {
  try {
    const info = uni.getSystemInfoSync();
    safeAreaBottom.value = info.safeAreaInsets?.bottom || 0;
    windowHeight.value = info.windowHeight || info.screenHeight || 667;
  } catch {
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

function fillForm(address) {
  resetForm();
  if (!address) return;

  if (address.id != null) {
    editId.value = Number(address.id);
  }

  form.name = address.name || "";
  const phone = String(address.phone || "");
  // 列表脱敏手机号不可直接回填提交，留空让用户重填
  form.phone = phone.includes("*") ? "" : phone;
  form.province = address.province || "";
  form.city = address.city || "";
  form.district = address.district || "";
  form.detail = address.detail || "";
  form.is_default = Boolean(address.is_default);
}

function syncPickerColumns(indexes) {
  const resolved = resolveRegionByIndexes(indexes);
  provinceList.value = resolved.provinceList;
  cityList.value = resolved.cityList;
  districtList.value = resolved.districtList;
  pickerIndexes.value = resolved.indexes;
  return resolved;
}

function openRegionPicker() {
  uni.hideKeyboard();
  const base = form.province
    ? resolveRegionIndexes({
        province: form.province,
        city: form.city,
        district: form.district,
      })
    : resolveRegionByIndexes([0, 0, 0]);
  syncPickerColumns(base.indexes);
  regionPickerVisible.value = true;
}

function closeRegionPicker() {
  regionPickerVisible.value = false;
}

function onPickerChange(e) {
  const next = (e.detail?.value || [0, 0, 0]).map((n) => Number(n) || 0);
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
  const resolved = resolveRegionByIndexes(pickerIndexes.value);
  form.province = resolved.province;
  form.city = resolved.city;
  form.district = resolved.district;
  closeRegionPicker();
}

function onMaskTap() {
  if (regionPickerVisible.value) {
    closeRegionPicker();
    return;
  }
  close();
}

function close() {
  uni.hideKeyboard();
  regionPickerVisible.value = false;
  keyboardHeight.value = 0;
  innerVisible.value = false;
  emit("update:visible", false);
  emit("close");
}

function onDefaultChange(e) {
  form.is_default = Boolean(e.detail?.value);
}

function onDetailInput(e) {
  form.detail = e.detail?.value ?? "";
}

function onNameInput(e) {
  form.name = e.detail?.value ?? "";
}

function onPhoneInput(e) {
  const raw = String(e.detail?.value ?? "").replace(/\D/g, "").slice(0, 11);
  form.phone = raw;
}

function onCountryCodeTap() {
  uni.showToast({ title: "暂仅支持 +86", icon: "none" });
}

function onFieldFocus(fieldId) {
  scrollIntoView.value = "";
  setTimeout(() => {
    scrollIntoView.value = fieldId;
  }, 50);
}

function validateForm() {
  if (!form.province || !form.city || !form.district) {
    uni.showToast({ title: "请选择所在地区", icon: "none" });
    return false;
  }
  if (!String(form.detail || "").trim()) {
    uni.showToast({ title: "请填写详细地址", icon: "none" });
    return false;
  }
  if (!String(form.name || "").trim()) {
    uni.showToast({ title: "请填写收货人名字", icon: "none" });
    return false;
  }
  const phone = String(form.phone || "").trim();
  if (!phone) {
    uni.showToast({
      title: isEdit.value ? "请重新填写手机号" : "请填写手机号",
      icon: "none",
    });
    return false;
  }
  if (!PHONE_REG.test(phone)) {
    uni.showToast({ title: "手机号格式不正确", icon: "none" });
    return false;
  }
  return true;
}

function buildPayload() {
  return {
    name: String(form.name || "").trim(),
    phone: String(form.phone || "").trim(),
    province: String(form.province || "").trim(),
    city: String(form.city || "").trim(),
    district: String(form.district || "").trim(),
    detail: String(form.detail || "").trim(),
    is_default: Boolean(form.is_default),
  };
}

async function onSave() {
  if (saving.value) return;
  if (!validateForm()) return;

  const payload = buildPayload();
  saving.value = true;

  try {
    let result = null;

    if (isEdit.value) {
      result = await updateAddress(editId.value, payload);
      emit("saved", {
        mode: "edit",
        id: editId.value,
        address: result,
        form: payload,
      });
    } else {
      result = await createAddress(payload);
      emit("saved", { mode: "create", address: result, form: payload });
    }

    uni.showToast({ title: "保存成功", icon: "success" });
    close();
  } catch (err) {
    uni.showToast({
      title: err?.message || "保存失败",
      icon: "none",
    });
  } finally {
    saving.value = false;
  }
}

function onKeyboardHeightChange(res) {
  keyboardHeight.value = Math.max(0, Number(res?.height) || 0);
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      readSafeArea();
      fillForm(props.address);
      // 预热城市列
      if (form.province) {
        cityList.value = getCities(form.province);
        districtList.value = getDistricts(form.province, form.city);
      } else {
        const boot = resolveRegionByIndexes([0, 0, 0]);
        cityList.value = boot.cityList;
        districtList.value = boot.districtList;
      }
      innerVisible.value = true;
      // #ifdef MP-WEIXIN || APP-PLUS || H5
      try {
        uni.onKeyboardHeightChange(onKeyboardHeightChange);
      } catch {
        /* ignore */
      }
      // #endif
    } else if (innerVisible.value) {
      uni.hideKeyboard();
      regionPickerVisible.value = false;
      keyboardHeight.value = 0;
      innerVisible.value = false;
      // #ifdef MP-WEIXIN || APP-PLUS || H5
      try {
        uni.offKeyboardHeightChange(onKeyboardHeightChange);
      } catch {
        /* ignore */
      }
      // #endif
    }
  },
  { immediate: true }
);

defineExpose({
  open(address = null) {
    fillForm(address);
    emit("update:visible", true);
  },
  close,
});
</script>

<style lang="scss" scoped>
@import "@/styles/design-tokens.scss";

.addr-edit-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background-color: rgba(27, 28, 28, 0.45);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.addr-edit-panel {
  width: 100%;
  background-color: $ds-surface-container-lowest;
  border-radius: $ds-rounded-lg $ds-rounded-lg 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
  transition: padding-bottom 0.15s ease;
}

.addr-edit-scroll {
  flex: 1;
  min-height: 0;
  height: 0;
}

.addr-edit-form {
  margin: 0 $ds-container-padding;
  border-radius: 10px;
  background-color: $ds-surface-container-lowest;
  overflow: hidden;
}

.addr-edit-form--padded {
  margin-top: 16px;
}

.addr-edit-row {
  min-height: 52px;
  padding: 12px 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  box-sizing: border-box;
}

.addr-edit-row--region {
  align-items: flex-start;
  padding-top: 14px;
  padding-bottom: 14px;
}

.addr-edit-row--block-head {
  min-height: auto;
  padding-bottom: 8px;
}

.addr-edit-row--phone {
  padding-top: 12px;
}

.addr-edit-row__label-wrap {
  width: 96px;
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
}

.addr-edit-row__label-wrap--phone {
  width: 72px;
}

.addr-edit-required {
  width: 10px;
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-secondary-container;
  font-weight: 600;
}

.addr-edit-label {
  font-size: $ds-font-product-title-size;
  font-weight: $ds-font-category-active-weight;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
}

.addr-edit-label--wide {
  width: auto;
}

.addr-edit-row__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  padding-right: 8px;
}

.addr-edit-row__value {
  flex: 1;
  min-width: 0;
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.addr-edit-row__value--placeholder {
  color: $ds-outline;
}

.addr-edit-default {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  margin-left: 4px;
}

.addr-edit-default__text {
  font-size: $ds-font-label-sm-size;
  font-weight: $ds-font-label-sm-weight;
  line-height: $ds-font-label-sm-line-height;
  color: $ds-on-surface-variant;
  margin-bottom: 4px;
}

.addr-edit-default__switch {
  transform: scale(0.82);
  transform-origin: right center;
}

.addr-edit-gap {
  height: 10px;
  margin: 0 -#{$ds-container-padding};
  background-color: $ds-surface-container-low;
}

.addr-edit-divider {
  height: 1px;
  background-color: $ds-surface-container;
  transform: scaleY(0.5);
  transform-origin: top;
}

.addr-edit-block {
  padding-bottom: 12px;
}

.addr-edit-textarea {
  width: 100%;
  min-height: 72px;
  padding: 0;
  font-size: $ds-font-product-title-size;
  line-height: 22px;
  color: $ds-on-surface;
  box-sizing: border-box;
}

.addr-edit-input {
  flex: 1;
  min-width: 0;
  height: 24px;
  font-size: $ds-font-product-title-size;
  line-height: 24px;
  color: $ds-on-surface;
}

.addr-edit-cc {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-right: 8px;
  padding-right: 8px;
  border-right: 1px solid $ds-surface-container-high;
}

.addr-edit-cc__text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface;
  margin-right: 2px;
}

.addr-edit-placeholder {
  color: $ds-outline;
}

.addr-edit-scroll-spacer {
  width: 100%;
}

.addr-edit-footer {
  flex-shrink: 0;
  padding: 8px $ds-container-padding 0;
  background-color: $ds-surface-container-lowest;
  box-sizing: border-box;
  box-shadow: 0 -4px 12px rgba(27, 28, 28, 0.04);
}

.addr-edit-save {
  height: 48px;
  border-radius: $ds-rounded-default;
  background: linear-gradient(
    90deg,
    $ds-tertiary 0%,
    $ds-tertiary-container 100%
  );
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: $ds-shadow-sm;
}

.addr-edit-save:active {
  transform: scale(0.98);
}

.addr-edit-save--disabled {
  opacity: 0.6;
}

.addr-edit-save__text {
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  line-height: $ds-font-section-header-line-height;
  color: $ds-on-tertiary;
}

.addr-region-mask {
  position: absolute;
  inset: 0;
  z-index: 2;
  background-color: rgba(27, 28, 28, 0.35);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.addr-region-sheet {
  background-color: $ds-surface-container-lowest;
  border-radius: $ds-rounded-lg $ds-rounded-lg 0 0;
  padding-bottom: env(safe-area-inset-bottom);
}

.addr-region-sheet__header {
  height: 48px;
  padding: 0 $ds-card-inner-padding;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid $ds-surface-container;
  box-sizing: border-box;
}

.addr-region-sheet__title {
  font-size: $ds-font-section-header-size;
  font-weight: $ds-font-section-header-weight;
  color: $ds-on-surface;
}

.addr-region-sheet__cancel {
  font-size: $ds-font-category-size;
  color: $ds-outline;
  width: 48px;
}

.addr-region-sheet__confirm {
  font-size: $ds-font-category-size;
  font-weight: $ds-font-category-active-weight;
  color: $ds-primary;
  width: 48px;
  text-align: right;
}

.addr-region-picker {
  height: 240px;
  width: 100%;
}

.addr-region-picker__item {
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.addr-region-picker__text {
  font-size: $ds-font-product-title-size;
  color: $ds-on-surface;
}
</style>
