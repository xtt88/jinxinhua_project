<template>
  <view class="placeholder-page">
    <text class="placeholder-page__text">个人信息编辑功能开发中</text>
  </view>
</template>

<script setup>
</script>

<style lang="scss" scoped>
@import "@/styles/design-tokens.scss";

.placeholder-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: $ds-surface-container-low;
  padding: $ds-card-inner-padding;
  box-sizing: border-box;
}

.placeholder-page__text {
  font-size: $ds-font-product-title-size;
  line-height: $ds-font-product-title-line-height;
  color: $ds-on-surface-variant;
}
</style>
