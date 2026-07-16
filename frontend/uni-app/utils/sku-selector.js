/**
 * SKU 规格选择器工具
 *
 * 实现淘宝 / 京东式「路径依赖」互斥：
 * - 同组单选
 * - 已选规格会实时禁用其他维度上无法拼出「有货 SKU」的选项
 * - 取消 / 切换已选后，原先禁用的选项若重新合法则自动恢复
 */

/**
 * 演示用 Mock（与业务接口字段兼容：attributes = specs）
 * 有效组合仅 3 条，其中一条库存为 0：
 * - 克重90 + 规格100 → 有货
 * - 克重90 + 规格1   → 缺货（应禁用）
 * - 克重1  + 规格100 → 有货
 * - 克重1  + 规格1   → 不存在（应禁用）
 */
export const DEMO_SKU_MOCK = {
  attribute_keys: ["克重", "规格"],
  specs: [
    { name: "克重", values: ["90", "1"] },
    { name: "规格", values: ["100", "1"] },
  ],
  skus: [
    {
      id: 1,
      attributes: { 克重: "90", 规格: "100" },
      stock: 10,
      price: 100000,
    },
    {
      id: 2,
      attributes: { 克重: "90", 规格: "1" },
      stock: 0,
      price: 100000,
    },
    {
      id: 3,
      attributes: { 克重: "1", 规格: "100" },
      stock: 5,
      price: 200000,
    },
  ],
};

/** 统一读取 SKU 属性（兼容 attributes / specs） */
function getSkuAttrs(sku) {
  if (sku?.attributes && typeof sku.attributes === "object") {
    return sku.attributes;
  }
  if (sku?.specs && typeof sku.specs === "object") {
    return sku.specs;
  }
  return {};
}

/**
 * 解析规格维度名称列表（优先 attribute_keys / specs，否则从 SKU 推导）
 * @param {object} detail 商品详情
 */
export function resolveSpecKeys(detail) {
  const fromProduct = Array.isArray(detail?.attribute_keys)
    ? detail.attribute_keys.filter(Boolean)
    : [];
  if (fromProduct.length > 0) {
    return fromProduct;
  }

  if (Array.isArray(detail?.specs) && detail.specs.length > 0) {
    return detail.specs.map((row) => row.name).filter(Boolean);
  }

  const skus = Array.isArray(detail?.skus) ? detail.skus : [];
  const keyOrder = [];
  const keySet = new Set();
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

/**
 * 从 SKU 列表生成规格组与按钮列表
 * @param {object} detail
 * @returns {Array<{ key: string, values: Array<{ name: string, value: string }> }>}
 */
export function buildSpecDimensions(detail) {
  if (!detail) return [];

  const keys = resolveSpecKeys(detail);
  const skus = Array.isArray(detail.skus) ? detail.skus : [];

  // 若后端直接给了 specs.values，优先用其顺序展示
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
          value: String(value),
        })),
      };
    }

    const valueSet = new Set();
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
        value,
      })),
    };
  });
}

/**
 * 构建「规格值 → 有货 SKU 列表」路径映射
 *
 * 算法原理：
 * 1. 只收录 stock > 0 的 SKU（无库存组合一律不进入可达路径）
 * 2. pathMap 的 key 为 `${维度名}\0${规格值}`
 * 3. value 为包含该规格值的全部有货 SKU
 *
 * 后续判定某个选项是否可选时，只需在 pathMap 取出候选 SKU，
 * 再核对是否兼容「其余已选规格」，无需每次全表暴力扫描无货 SKU。
 *
 * @param {object} detail
 * @returns {Map<string, object[]>}
 */
export function getPathMap(detail) {
  const map = new Map();
  const skus = Array.isArray(detail?.skus) ? detail.skus : [];

  skus.forEach((sku) => {
    if (Number(sku.stock) <= 0) return;

    const attrs = getSkuAttrs(sku);
    Object.keys(attrs).forEach((key) => {
      const value = attrs[key];
      if (value == null || value === "") return;

      const pathKey = `${key}\0${String(value)}`;
      if (!map.has(pathKey)) {
        map.set(pathKey, []);
      }
      map.get(pathKey).push(sku);
    });
  });

  return map;
}

/**
 * 判断某规格值在当前已选组合下是否可点
 *
 * 核心规则：
 * 存在至少一个「有货 SKU」同时满足：
 *   1) 该维度值 == specValue
 *   2) 与其余已选维度的值兼容（可组成有效组合，不要求全部选满）
 *
 * @param {object} detail
 * @param {Record<string, string>} selectedSpecs 当前已选规格
 * @param {string} specKey 当前维度名
 * @param {string} specValue 候选规格值
 * @param {Map<string, object[]>} [pathMap] 可传入缓存的路径图
 */
export function isSpecOptionAvailable(
  detail,
  selectedSpecs,
  specKey,
  specValue,
  pathMap
) {
  const keys = resolveSpecKeys(detail);
  const map = pathMap || getPathMap(detail);
  const candidates = map.get(`${specKey}\0${String(specValue)}`) || [];

  return candidates.some((sku) => {
    const attrs = getSkuAttrs(sku);

    // 与其余已选维度兼容即可（路径依赖：已选会缩小可达集合）
    for (const key of keys) {
      if (key === specKey) continue;
      const selected = selectedSpecs?.[key];
      if (selected != null && selected !== "" && String(attrs[key]) !== String(selected)) {
        return false;
      }
    }

    return true;
  });
}

/**
 * 选项是否应禁用（Template 中绑定 disabled class）
 * 语义取反 isSpecOptionAvailable，方便模板阅读
 */
export function isOptionDisabled(
  detail,
  selectedSpecs,
  specKey,
  specValue,
  pathMap
) {
  return !isSpecOptionAvailable(
    detail,
    selectedSpecs,
    specKey,
    specValue,
    pathMap
  );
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
    const value = specs?.[key];
    return value != null && value !== "";
  });
  if (!allSelected) {
    return null;
  }

  return (
    skus.find((sku) => {
      const attrs = getSkuAttrs(sku);
      return keys.every((key) => String(attrs[key]) === String(specs[key]));
    }) || null
  );
}

/**
 * 规格变更后清理已失效的选中项（联动恢复的前提）
 * 例如：已选「克重=90 + 规格=1」，但该组合无货，则剔除非法项
 *
 * @param {object} detail
 * @param {Record<string, string>} specs
 * @param {Map<string, object[]>} [pathMap]
 */
export function sanitizeSelectedSpecs(detail, specs, pathMap) {
  const next = { ...(specs || {}) };
  const keys = resolveSpecKeys(detail);
  const map = pathMap || getPathMap(detail);

  // 多轮清理：剔除一个非法项后，可能让其他项重新评估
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

/**
 * 为每个维度预选第一个有库存的可选项（打开面板时可选调用）
 * @param {object} detail
 */
export function buildDefaultSelectedSpecs(detail) {
  const keys = resolveSpecKeys(detail);
  const dimensions = buildSpecDimensions(detail);
  const pathMap = getPathMap(detail);
  const selected = {};

  keys.forEach((key) => {
    const dimension = dimensions.find((row) => row.key === key);
    const options = dimension?.values || [];
    const available = options.find(
      (opt) => !isOptionDisabled(detail, selected, key, opt.value, pathMap)
    );
    if (available) {
      selected[key] = available.value;
    }
  });

  return selected;
}

/**
 * 将已选规格格式化为展示文本，如「克重:90 / 规格:100」
 * @param {Record<string, string>} selectedSpecs
 * @param {string[]} [keyOrder]
 */
export function formatSelectedSpecsText(selectedSpecs, keyOrder) {
  const specs = selectedSpecs || {};
  const keys =
    Array.isArray(keyOrder) && keyOrder.length > 0
      ? keyOrder.filter((key) => specs[key] != null && specs[key] !== "")
      : Object.keys(specs).filter((key) => specs[key] != null && specs[key] !== "");

  if (keys.length === 0) {
    return "请选择规格";
  }

  return keys.map((key) => `${key}:${specs[key]}`).join(" / ");
}
