"use strict";
function getSkuAttrs(sku) {
  if ((sku == null ? void 0 : sku.attributes) && typeof sku.attributes === "object") {
    return sku.attributes;
  }
  if ((sku == null ? void 0 : sku.specs) && typeof sku.specs === "object") {
    return sku.specs;
  }
  return {};
}
function resolveSpecKeys(detail) {
  const fromProduct = Array.isArray(detail == null ? void 0 : detail.attribute_keys) ? detail.attribute_keys.filter(Boolean) : [];
  if (fromProduct.length > 0) {
    return fromProduct;
  }
  if (Array.isArray(detail == null ? void 0 : detail.specs) && detail.specs.length > 0) {
    return detail.specs.map((row) => row.name).filter(Boolean);
  }
  const skus = Array.isArray(detail == null ? void 0 : detail.skus) ? detail.skus : [];
  const keyOrder = [];
  const keySet = /* @__PURE__ */ new Set();
  skus.forEach((sku) => {
    Object.keys(getSkuAttrs(sku)).forEach((key) => {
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
  const specsList = Array.isArray(detail.specs) ? detail.specs : [];
  const specsValueMap = new Map(
    specsList.map((row) => [row.name, Array.isArray(row.values) ? row.values : []])
  );
  return keys.map((key) => {
    const preset = specsValueMap.get(key);
    if (preset && preset.length > 0) {
      return {
        key,
        values: preset.map((value) => ({
          name: String(value),
          value: String(value)
        }))
      };
    }
    const valueSet = /* @__PURE__ */ new Set();
    skus.forEach((sku) => {
      const value = getSkuAttrs(sku)[key];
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
function getPathMap(detail) {
  const map = /* @__PURE__ */ new Map();
  const skus = Array.isArray(detail == null ? void 0 : detail.skus) ? detail.skus : [];
  skus.forEach((sku) => {
    if (Number(sku.stock) <= 0)
      return;
    const attrs = getSkuAttrs(sku);
    Object.keys(attrs).forEach((key) => {
      const value = attrs[key];
      if (value == null || value === "")
        return;
      const pathKey = `${key}\0${String(value)}`;
      if (!map.has(pathKey)) {
        map.set(pathKey, []);
      }
      map.get(pathKey).push(sku);
    });
  });
  return map;
}
function isSpecOptionAvailable(detail, selectedSpecs, specKey, specValue, pathMap) {
  const keys = resolveSpecKeys(detail);
  const map = pathMap || getPathMap(detail);
  const candidates = map.get(`${specKey}\0${String(specValue)}`) || [];
  return candidates.some((sku) => {
    const attrs = getSkuAttrs(sku);
    for (const key of keys) {
      if (key === specKey)
        continue;
      const selected = selectedSpecs == null ? void 0 : selectedSpecs[key];
      if (selected != null && selected !== "" && String(attrs[key]) !== String(selected)) {
        return false;
      }
    }
    return true;
  });
}
function isOptionDisabled(detail, selectedSpecs, specKey, specValue, pathMap) {
  return !isSpecOptionAvailable(
    detail,
    selectedSpecs,
    specKey,
    specValue,
    pathMap
  );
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
    const value = specs == null ? void 0 : specs[key];
    return value != null && value !== "";
  });
  if (!allSelected) {
    return null;
  }
  return skus.find((sku) => {
    const attrs = getSkuAttrs(sku);
    return keys.every((key) => String(attrs[key]) === String(specs[key]));
  }) || null;
}
function sanitizeSelectedSpecs(detail, specs, pathMap) {
  const next = { ...specs || {} };
  const keys = resolveSpecKeys(detail);
  const map = pathMap || getPathMap(detail);
  let changed = true;
  while (changed) {
    changed = false;
    keys.forEach((key) => {
      const value = next[key];
      if (value == null || value === "") {
        if (key in next) {
          delete next[key];
          changed = true;
        }
        return;
      }
      if (!isSpecOptionAvailable(detail, next, key, value, map)) {
        delete next[key];
        changed = true;
      }
    });
  }
  return next;
}
function buildDefaultSelectedSpecs(detail) {
  const keys = resolveSpecKeys(detail);
  const dimensions = buildSpecDimensions(detail);
  const pathMap = getPathMap(detail);
  const selected = {};
  keys.forEach((key) => {
    const dimension = dimensions.find((row) => row.key === key);
    const options = (dimension == null ? void 0 : dimension.values) || [];
    const available = options.find(
      (opt) => !isOptionDisabled(detail, selected, key, opt.value, pathMap)
    );
    if (available) {
      selected[key] = available.value;
    }
  });
  return selected;
}
function formatSelectedSpecsText(selectedSpecs, keyOrder) {
  const specs = selectedSpecs || {};
  const keys = Array.isArray(keyOrder) && keyOrder.length > 0 ? keyOrder.filter((key) => specs[key] != null && specs[key] !== "") : Object.keys(specs).filter((key) => specs[key] != null && specs[key] !== "");
  if (keys.length === 0) {
    return "请选择规格";
  }
  return keys.map((key) => `${key}:${specs[key]}`).join(" / ");
}
exports.buildDefaultSelectedSpecs = buildDefaultSelectedSpecs;
exports.buildSpecDimensions = buildSpecDimensions;
exports.findSkuBySpecs = findSkuBySpecs;
exports.formatSelectedSpecsText = formatSelectedSpecsText;
exports.getPathMap = getPathMap;
exports.isOptionDisabled = isOptionDisabled;
exports.resolveSpecKeys = resolveSpecKeys;
exports.sanitizeSelectedSpecs = sanitizeSelectedSpecs;
