"use strict";
require("../../common/vendor.js");
const config_index = require("../../config/index.js");
const utils_mock_product = require("../mock/product.js");
function parseJsonArray(value) {
  if (value == null)
    return [];
  if (Array.isArray(value))
    return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}
function normalizeAttributeSchema(schema) {
  if (!schema)
    return null;
  if (Array.isArray(schema)) {
    return schema.map((item) => ({
      key: item.key,
      values: Array.isArray(item.values) ? item.values : []
    }));
  }
  if (Array.isArray(schema.keys)) {
    return schema.keys.map((key) => ({ key, values: [] }));
  }
  return null;
}
function normalizeCategoryNode(node) {
  if (!node)
    return null;
  return {
    ...node,
    attribute_schema: normalizeAttributeSchema(node.attribute_schema),
    children: Array.isArray(node.children) ? node.children.map((child) => normalizeCategoryNode(child)) : []
  };
}
function normalizeProductListItem(raw) {
  if (!raw)
    return null;
  return {
    ...raw,
    main_images: parseJsonArray(raw.main_images),
    attribute_keys: parseJsonArray(raw.attribute_keys),
    // 列表接口无 SKU 维度，规格筛选依赖客户端已加载的商品字段
    attributes: raw.attributes && typeof raw.attributes === "object" ? raw.attributes : {}
  };
}
function normalizeProductDetail(raw) {
  if (!raw)
    return null;
  const mainImages = parseJsonArray(raw.main_images);
  const coverImages = parseJsonArray(raw.cover_images).length > 0 ? parseJsonArray(raw.cover_images) : mainImages;
  return {
    ...raw,
    main_images: mainImages,
    cover_images: coverImages,
    detail_images: parseJsonArray(raw.detail_images),
    attribute_keys: parseJsonArray(raw.attribute_keys),
    skus: (Array.isArray(raw.skus) ? raw.skus : []).map((sku) => ({
      ...sku,
      images: parseJsonArray(sku.images),
      attributes: sku.attributes && typeof sku.attributes === "object" ? sku.attributes : {}
    }))
  };
}
let cachedCategoryTree = null;
async function loadCategoryTreeCached() {
  if (cachedCategoryTree) {
    return cachedCategoryTree;
  }
  {
    const data = await utils_mock_product.mockFetchCategoryTree(config_index.MOCK_REQUEST_DELAY_MS);
    cachedCategoryTree = (Array.isArray(data) ? data : []).map(
      (node) => normalizeCategoryNode(node)
    );
    return cachedCategoryTree;
  }
}
async function fetchCategoryTree() {
  const tree = await loadCategoryTreeCached();
  return tree.map((node) => normalizeCategoryNode(node));
}
async function fetchProductList(params = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 20));
  const requestParams = {
    ...params,
    page,
    pageSize,
    status: params.status ?? 1
  };
  {
    const data = await utils_mock_product.mockFetchProductList(
      requestParams,
      config_index.MOCK_REQUEST_DELAY_MS
    );
    return {
      list: (Array.isArray(data == null ? void 0 : data.list) ? data.list : []).map((item) => normalizeProductListItem(item)).filter(Boolean),
      total: Number(data == null ? void 0 : data.total) || 0,
      page: Number(data == null ? void 0 : data.page) || page,
      pageSize: Number(data == null ? void 0 : data.pageSize) || pageSize
    };
  }
}
async function fetchProductDetail(id) {
  const productId = Number(id);
  if (!productId) {
    return Promise.reject(new Error("无效的商品 ID"));
  }
  {
    const data = await utils_mock_product.mockFetchProductDetail(
      productId,
      config_index.MOCK_REQUEST_DELAY_MS
    );
    return normalizeProductDetail(data);
  }
}
exports.fetchCategoryTree = fetchCategoryTree;
exports.fetchProductDetail = fetchProductDetail;
exports.fetchProductList = fetchProductList;
