"use strict";
function resolveSpecKeys(detail) {
  const fromProduct = Array.isArray(detail == null ? void 0 : detail.attribute_keys) ? detail.attribute_keys.filter(Boolean) : [];
  if (fromProduct.length > 0) {
    return fromProduct;
  }
  const skus = Array.isArray(detail == null ? void 0 : detail.skus) ? detail.skus : [];
  const keyOrder = [];
  const keySet = /* @__PURE__ */ new Set();
  skus.forEach((sku) => {
    Object.keys(sku.attributes || {}).forEach((key) => {
      if (!keySet.has(key)) {
        keySet.add(key);
        keyOrder.push(key);
      }
    });
  });
  return keyOrder;
}
function buildSpecDimensions(detail) {
  if (!detail)
    return [];
  const keys = resolveSpecKeys(detail);
  const skus = Array.isArray(detail.skus) ? detail.skus : [];
  return keys.map((key) => {
    const valueSet = /* @__PURE__ */ new Set();
    skus.forEach((sku) => {
      var _a;
      const value = (_a = sku.attributes) == null ? void 0 : _a[key];
      if (value != null && value !== "") {
        valueSet.add(String(value));
      }
    });
    return {
      key,
      values: Array.from(valueSet).map((value) => ({
        name: value,
        value
      }))
    };
  });
}
function findSkuBySpecs(detail, specs) {
  if (!detail)
    return null;
  const keys = resolveSpecKeys(detail);
  const skus = Array.isArray(detail.skus) ? detail.skus : [];
  if (keys.length === 0) {
    return skus.find((sku) => Number(sku.stock) > 0) || skus[0] || null;
  }
  const allSelected = keys.every((key) => {
    const value = specs[key];
    return value != null && value !== "";
  });
  if (!allSelected) {
    return null;
  }
  return skus.find(
    (sku) => keys.every((key) => {
      var _a;
      return ((_a = sku.attributes) == null ? void 0 : _a[key]) === specs[key];
    })
  ) || null;
}
function isSpecOptionAvailable(detail, selectedSpecs, specKey, specValue) {
  const skus = Array.isArray(detail == null ? void 0 : detail.skus) ? detail.skus : [];
  const keys = resolveSpecKeys(detail);
  return skus.some((sku) => {
    const attrs = sku.attributes || {};
    if (attrs[specKey] !== specValue) {
      return false;
    }
    if (Number(sku.stock) <= 0) {
      return false;
    }
    for (const key of keys) {
      if (key === specKey)
        continue;
      const selected = selectedSpecs[key];
      if (selected != null && selected !== "" && attrs[key] !== selected) {
        return false;
      }
    }
    return true;
  });
}
function sanitizeSelectedSpecs(detail, specs) {
  const next = { ...specs };
  const keys = resolveSpecKeys(detail);
  keys.forEach((key) => {
    const value = next[key];
    if (value == null || value === "") {
      delete next[key];
      return;
    }
    if (!isSpecOptionAvailable(detail, next, key, value)) {
      delete next[key];
    }
  });
  return next;
}
exports.buildSpecDimensions = buildSpecDimensions;
exports.findSkuBySpecs = findSkuBySpecs;
exports.isSpecOptionAvailable = isSpecOptionAvailable;
exports.sanitizeSelectedSpecs = sanitizeSelectedSpecs;
