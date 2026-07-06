import request from "@/utils/request.js";
import {
  USE_PRODUCT_MOCK,
  MOCK_REQUEST_DELAY_MS,
} from "@/config/index.js";
import {
  mockFetchCategoryTree,
  mockFetchProductList,
  mockFetchProductDetail,
} from "@/utils/mock/product.js";

function parseBody(res) {
  const raw = res.data;
  if (raw == null) return null;
  if (typeof raw === "object") return raw;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return null;
}

function unwrap(res) {
  const body = parseBody(res);
  if (!body || body.code !== 0) {
    const msg = body && body.msg ? body.msg : "请求失败";
    throw new Error(msg);
  }
  return body.data;
}

function parseJsonArray(value) {
  if (value == null) return [];
  if (Array.isArray(value)) return value;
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

/**
 * 将后端 attribute_schema（{ keys: string[] }）转为页面筛选组件可用的结构
 */
function normalizeAttributeSchema(schema) {
  if (!schema) return null;
  if (Array.isArray(schema)) {
    return schema.map((item) => ({
      key: item.key,
      values: Array.isArray(item.values) ? item.values : [],
    }));
  }
  if (Array.isArray(schema.keys)) {
    return schema.keys.map((key) => ({ key, values: [] }));
  }
  return null;
}

function normalizeCategoryNode(node) {
  if (!node) return null;
  return {
    ...node,
    attribute_schema: normalizeAttributeSchema(node.attribute_schema),
    children: Array.isArray(node.children)
      ? node.children.map((child) => normalizeCategoryNode(child))
      : [],
  };
}

function normalizeProductListItem(raw) {
  if (!raw) return null;
  return {
    ...raw,
    main_images: parseJsonArray(raw.main_images),
    attribute_keys: parseJsonArray(raw.attribute_keys),
    // 列表接口无 SKU 维度，规格筛选依赖客户端已加载的商品字段
    attributes:
      raw.attributes && typeof raw.attributes === "object" ? raw.attributes : {},
  };
}

function normalizeProductDetail(raw) {
  if (!raw) return null;
  const mainImages = parseJsonArray(raw.main_images);
  const coverImages =
    parseJsonArray(raw.cover_images).length > 0
      ? parseJsonArray(raw.cover_images)
      : mainImages;

  return {
    ...raw,
    main_images: mainImages,
    cover_images: coverImages,
    detail_images: parseJsonArray(raw.detail_images),
    attribute_keys: parseJsonArray(raw.attribute_keys),
    skus: (Array.isArray(raw.skus) ? raw.skus : []).map((sku) => ({
      ...sku,
      images: parseJsonArray(sku.images),
      attributes:
        sku.attributes && typeof sku.attributes === "object"
          ? sku.attributes
          : {},
    })),
  };
}

/** 内存缓存分类树，供列表一级分类展开时复用 */
let cachedCategoryTree = null;

async function loadCategoryTreeCached() {
  if (cachedCategoryTree) {
    return cachedCategoryTree;
  }

  // ========== Mock 分支 ==========
  if (USE_PRODUCT_MOCK) {
    const data = await mockFetchCategoryTree(MOCK_REQUEST_DELAY_MS);
    cachedCategoryTree = (Array.isArray(data) ? data : []).map((node) =>
      normalizeCategoryNode(node)
    );
    return cachedCategoryTree;
  }
  // ========== 真实 API 分支 ==========

  const data = await request({
    url: "/api/products/categories/tree",
    method: "GET",
    skipAuth: true,
  }).then(unwrap);
  cachedCategoryTree = (Array.isArray(data) ? data : []).map((node) =>
    normalizeCategoryNode(node)
  );
  return cachedCategoryTree;
}

function findLevel1Node(tree, categoryId) {
  return tree.find((node) => Number(node.id) === Number(categoryId)) || null;
}

function paginateList(list, page, pageSize) {
  const start = (page - 1) * pageSize;
  return {
    list: list.slice(start, start + pageSize),
    total: list.length,
    page,
    pageSize,
  };
}

/**
 * 一级分类下商品分布在多个二级分类，合并子分类结果以兼容侧边栏一级选中逻辑
 */
async function fetchProductListByLevel1(level1Id, params) {
  const tree = await loadCategoryTreeCached();
  const level1Node = findLevel1Node(tree, level1Id);
  const childIds = (level1Node?.children || [])
    .map((child) => Number(child.id))
    .filter(Boolean);

  if (childIds.length === 0) {
    return paginateList([], Number(params.page) || 1, Number(params.pageSize) || 20);
  }

  const responses = await Promise.all(
    childIds.map((category_id) =>
      request({
        url: "/api/products",
        method: "GET",
        data: {
          ...params,
          category_id,
          page: 1,
          pageSize: 100,
        },
        skipAuth: true,
      }).then(unwrap)
    )
  );

  const mergedMap = new Map();
  responses.forEach((data) => {
    (Array.isArray(data?.list) ? data.list : []).forEach((item) => {
      mergedMap.set(item.id, normalizeProductListItem(item));
    });
  });

  const merged = Array.from(mergedMap.values());
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 20));
  const paginated = paginateList(merged, page, pageSize);

  return {
    ...paginated,
    list: paginated.list,
  };
}

/**
 * 获取商品分类树
 * @returns {Promise<Array>}
 */
export async function fetchCategoryTree() {
  const tree = await loadCategoryTreeCached();
  return tree.map((node) => normalizeCategoryNode(node));
}

/**
 * 分页获取商品列表
 * @param {{ category_id?: number, keyword?: string, page?: number, pageSize?: number }} params
 */
export async function fetchProductList(params = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 20));
  const requestParams = {
    ...params,
    page,
    pageSize,
    status: params.status ?? 1,
  };

  // ========== Mock 分支（不发起网络请求，模拟延迟后返回本地数据）==========
  if (USE_PRODUCT_MOCK) {
    const data = await mockFetchProductList(
      requestParams,
      MOCK_REQUEST_DELAY_MS
    );
    return {
      list: (Array.isArray(data?.list) ? data.list : [])
        .map((item) => normalizeProductListItem(item))
        .filter(Boolean),
      total: Number(data?.total) || 0,
      page: Number(data?.page) || page,
      pageSize: Number(data?.pageSize) || pageSize,
    };
  }
  // ========== 真实 API 分支 ==========

  if (params.category_id != null && params.category_id !== "") {
    const categoryId = Number(params.category_id);
    const tree = await loadCategoryTreeCached();
    const level1Node = findLevel1Node(tree, categoryId);
    if (level1Node) {
      return fetchProductListByLevel1(categoryId, requestParams);
    }
  }

  const data = await request({
    url: "/api/products",
    method: "GET",
    data: requestParams,
    skipAuth: true,
  }).then(unwrap);

  const list = (Array.isArray(data?.list) ? data.list : [])
    .map((item) => normalizeProductListItem(item))
    .filter(Boolean);

  return {
    list,
    total: Number(data?.total) || 0,
    page: Number(data?.page) || page,
    pageSize: Number(data?.pageSize) || pageSize,
  };
}

/**
 * 获取商品详情（含 SKU）
 * @param {number|string} id
 * @returns {Promise<object>}
 */
export async function fetchProductDetail(id) {
  const productId = Number(id);
  if (!productId) {
    return Promise.reject(new Error("无效的商品 ID"));
  }

  // ========== Mock 分支 ==========
  if (USE_PRODUCT_MOCK) {
    const data = await mockFetchProductDetail(
      productId,
      MOCK_REQUEST_DELAY_MS
    );
    return normalizeProductDetail(data);
  }
  // ========== 真实 API 分支 ==========

  const data = await request({
    url: `/api/products/${productId}`,
    method: "GET",
    skipAuth: true,
  }).then(unwrap);

  const detail = normalizeProductDetail(data);
  if (!detail) {
    return Promise.reject(new Error("商品不存在"));
  }
  return detail;
}
