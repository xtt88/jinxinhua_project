/**
 * SKU 规格选择器工具
 * 根据 SKU 列表与库存计算规格按钮矩阵及禁用状态
 */

/**
 * 解析规格维度名称列表（优先 attribute_keys，否则从 SKU attributes 推导）
 * @param {object} detail 商品详情
 */
export function resolveSpecKeys(detail) {
  const fromProduct = Array.isArray(detail?.attribute_keys)
    ? detail.attribute_keys.filter(Boolean)
    : [];
  if (fromProduct.length > 0) {
    return fromProduct;
  }

  const skus = Array.isArray(detail?.skus) ? detail.skus : [];
  const keyOrder = [];
  const keySet = new Set();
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

/**
 * 从 SKU 列表生成规格组与按钮列表
 * @param {object} detail
 * @returns {Array<{ key: string, values: Array<{ name: string, value: string }> }>}
 */
export function buildSpecDimensions(detail) {
  if (!detail) return [];

  const keys = resolveSpecKeys(detail);
  const skus = Array.isArray(detail.skus) ? detail.skus : [];

  return keys.map((key) => {
    const valueSet = new Set();
    skus.forEach((sku) => {
      const value = sku.attributes?.[key];
      if (value != null && value !== "") {
        valueSet.add(String(value));
      }
    });

    return {
      key,
      values: Array.from(valueSet).map((value) => ({
        name: value,
        value,
      })),
    };
  });
}

/**
 * 根据已选规格找到唯一 SKU（需全部维度已选）
 * @param {object} detail
 * @param {Record<string, string>} specs
 */
export function findSkuBySpecs(detail, specs) {
  if (!detail) return null;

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

  return (
    skus.find((sku) =>
      keys.every((key) => sku.attributes?.[key] === specs[key])
    ) || null
  );
}

/**
 * 判断某规格值在当前已选组合下是否可点击
 *
 * 核心规则（按钮禁用仅由库存决定）：
 * - 存在至少一个 SKU 满足：
 *   1) 该维度值等于 value
 *   2) stock > 0
 *   3) 与其余已选维度的值兼容（可组成有效组合）
 * - 则按钮可点；否则禁用
 *
 * @param {object} detail
 * @param {Record<string, string>} selectedSpecs 当前已选规格
 * @param {string} specKey 当前维度名
 * @param {string} specValue 候选规格值
 */
export function isSpecOptionAvailable(detail, selectedSpecs, specKey, specValue) {
  const skus = Array.isArray(detail?.skus) ? detail.skus : [];
  const keys = resolveSpecKeys(detail);

  return skus.some((sku) => {
    const attrs = sku.attributes || {};

    if (attrs[specKey] !== specValue) {
      return false;
    }

    // 库存 <= 0 的 SKU 不参与可点判断
    if (Number(sku.stock) <= 0) {
      return false;
    }

    // 与其余已选维度兼容即可（不要求全部选满）
    for (const key of keys) {
      if (key === specKey) continue;
      const selected = selectedSpecs[key];
      if (selected != null && selected !== "" && attrs[key] !== selected) {
        return false;
      }
    }

    return true;
  });
}

/**
 * 规格变更后清理已失效的选中项（联动）
 * @param {object} detail
 * @param {Record<string, string>} specs
 */
export function sanitizeSelectedSpecs(detail, specs) {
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

/**
 * 为每个维度预选第一个有库存的可选项（打开面板时可选调用）
 * @param {object} detail
 */
export function buildDefaultSelectedSpecs(detail) {
  const keys = resolveSpecKeys(detail);
  const selected = {};

  keys.forEach((key) => {
    const dimension = buildSpecDimensions(detail).find((row) => row.key === key);
    const options = dimension?.values || [];
    const available = options.find((opt) =>
      isSpecOptionAvailable(detail, selected, key, opt.value)
    );
    if (available) {
      selected[key] = available.value;
    }
  });

  return selected;
}
