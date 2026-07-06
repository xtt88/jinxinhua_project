/**
 * 商品模块本地 Mock 数据
 * 仅在 config/index.js 中 USE_PRODUCT_MOCK === true 时生效
 */

import { generateSkusForProducts } from "@/utils/mock/generate-skus.js";

export { generateSkusForProducts };

/** 模拟网络延迟 */
export function mockDelay(ms = 600) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** 分类树 Mock（结构与 GET /api/products/categories/tree 一致） */
export const MOCK_CATEGORY_TREE = [
  {
    id: 1,
    parent_id: 0,
    name: "手机",
    level: 1,
    attribute_schema: null,
    children: [
      {
        id: 11,
        parent_id: 1,
        name: "Apple",
        level: 2,
        attribute_schema: {
          keys: ["存储容量", "机身颜色", "版本"],
        },
      },
      {
        id: 12,
        parent_id: 1,
        name: "Samsung",
        level: 2,
        attribute_schema: {
          keys: ["存储容量", "机身颜色"],
        },
      },
    ],
  },
  {
    id: 2,
    parent_id: 0,
    name: "平板",
    level: 1,
    attribute_schema: null,
    children: [
      {
        id: 21,
        parent_id: 2,
        name: "Apple",
        level: 2,
        attribute_schema: {
          keys: ["存储容量", "连接方式", "机身颜色"],
        },
      },
    ],
  },
  {
    id: 3,
    parent_id: 0,
    name: "配件",
    level: 1,
    attribute_schema: null,
    children: [
      {
        id: 31,
        parent_id: 3,
        name: "耳机",
        level: 2,
        attribute_schema: {
          keys: ["佩戴方式", "颜色"],
        },
      },
    ],
  },
];

/** 商品列表 Mock（结构与 GET /api/products 出参 list 项一致） */
export const MOCK_PRODUCT_LIST = [
  {
    id: 1,
    category_id: 11,
    brand_name: "Apple",
    product_name: "iPhone 16 Pro",
    description: "A18 Pro 芯片，钛金属机身，Pro 级摄像系统。",
    min_price: 899900,
    sales_count: 1280,
    main_images: ["https://picsum.photos/seed/iphone16pro/400/400"],
    attribute_keys: ["存储容量", "机身颜色", "版本"],
    attributes: { 存储容量: "256GB", 机身颜色: "黑色钛金属", 版本: "Pro" },
    status: 1,
  },
  {
    id: 2,
    category_id: 11,
    brand_name: "Apple",
    product_name: "iPhone 16",
    description: "A18 芯片，出色能效，灵动岛设计。",
    min_price: 599900,
    sales_count: 860,
    main_images: ["https://picsum.photos/seed/iphone16/400/400"],
    attribute_keys: ["存储容量", "机身颜色", "版本"],
    attributes: { 存储容量: "128GB", 机身颜色: "白色钛金属", 版本: "标准版" },
    status: 1,
  },
  {
    id: 3,
    category_id: 12,
    brand_name: "Samsung",
    product_name: "Galaxy S25 Ultra",
    description: "骁龙 8 至尊版，2 亿像素主摄，钛金属边框。",
    min_price: 969900,
    sales_count: 420,
    main_images: ["https://picsum.photos/seed/galaxys25/400/400"],
    attribute_keys: ["存储容量", "机身颜色"],
    attributes: { 存储容量: "512GB", 机身颜色: "钛黑" },
    status: 1,
  },
  {
    id: 4,
    category_id: 21,
    brand_name: "Apple",
    product_name: "iPad Pro 13",
    description: "M4 芯片，Ultra Retina XDR 显示屏。",
    min_price: 999900,
    sales_count: 310,
    main_images: ["https://picsum.photos/seed/ipadpro/400/400"],
    attribute_keys: ["存储容量", "连接方式", "机身颜色"],
    attributes: { 存储容量: "256GB", 连接方式: "Wi-Fi", 机身颜色: "深空灰" },
    status: 1,
  },
  {
    id: 5,
    category_id: 31,
    brand_name: "Apple",
    product_name: "AirPods Pro 2",
    description: "主动降噪，自适应音频，MagSafe 充电盒。",
    min_price: 189900,
    sales_count: 3200,
    main_images: ["https://picsum.photos/seed/airpods/400/400"],
    attribute_keys: ["佩戴方式", "颜色"],
    attributes: { 佩戴方式: "入耳式", 颜色: "白色" },
    status: 1,
  },
];

/** 由商品列表自动生成的 SKU（全局唯一 id） */
const { skusByProductId: MOCK_SKUS_BY_PRODUCT_ID } = generateSkusForProducts(
  MOCK_PRODUCT_LIST
);

/** 商品详情扩展字段（与列表合并后注入 skus） */
const MOCK_PRODUCT_DETAIL_EXTRA = {
  1: {
    description:
      "A18 Pro 芯片，性能与能效再跃升。\n\n钛金属机身，更轻更坚固。Pro 级摄像系统，记录每一刻精彩。",
    cover_images: ["https://picsum.photos/seed/iphone16pro/800/800"],
    detail_images: ["https://picsum.photos/seed/iphone16pro-detail/800/600"],
    service_phone: "400-666-8800",
    shipping_hours: 48,
  },
  2: {
    description: "A18 芯片，出色能效，灵动岛设计。",
    cover_images: ["https://picsum.photos/seed/iphone16/800/800"],
    detail_images: ["https://picsum.photos/seed/iphone16-detail/800/600"],
    service_phone: "400-666-8800",
    shipping_hours: 24,
  },
  3: {
    description: "骁龙 8 至尊版，2 亿像素主摄。",
    cover_images: ["https://picsum.photos/seed/galaxys25/800/800"],
    detail_images: ["https://picsum.photos/seed/galaxys25-detail/800/600"],
    service_phone: "400-888-9999",
    shipping_hours: 48,
  },
  4: {
    description: "M4 芯片，Ultra Retina XDR 显示屏。",
    cover_images: ["https://picsum.photos/seed/ipadpro/800/800"],
    detail_images: ["https://picsum.photos/seed/ipadpro-detail/800/600"],
    service_phone: "400-666-8800",
    shipping_hours: 48,
  },
  5: {
    description: "主动降噪，通透模式，自适应音频。",
    cover_images: ["https://picsum.photos/seed/airpods/800/800"],
    detail_images: ["https://picsum.photos/seed/airpods-detail/800/500"],
    service_phone: "400-666-8800",
    shipping_hours: 24,
  },
};

function buildMockProductDetails() {
  const details = {};
  MOCK_PRODUCT_LIST.forEach((product) => {
    const extra = MOCK_PRODUCT_DETAIL_EXTRA[product.id] || {};
    const skus = MOCK_SKUS_BY_PRODUCT_ID[product.id] || [];
    details[product.id] = {
      ...product,
      ...extra,
      main_images: extra.cover_images || product.main_images,
      min_price: skus.length
        ? Math.min(...skus.map((sku) => Number(sku.price) || 0))
        : product.min_price,
      skus,
    };
  });
  return details;
}

/** 商品详情 Mock（结构与 GET /api/products/:id 一致，skus 由 generateSkusForProducts 生成） */
export const MOCK_PRODUCT_DETAILS = buildMockProductDetails();

const LEVEL1_CHILD_MAP = {
  1: [11, 12],
  2: [21],
  3: [31],
};

function filterMockProductList(params = {}) {
  let list = MOCK_PRODUCT_LIST.filter((item) => Number(item.status) === 1);

  if (params.category_id != null && params.category_id !== "") {
    const categoryId = Number(params.category_id);
    const childIds = LEVEL1_CHILD_MAP[categoryId];
    if (childIds) {
      list = list.filter((item) => childIds.includes(item.category_id));
    } else {
      list = list.filter((item) => item.category_id === categoryId);
    }
  }

  if (params.keyword) {
    const kw = String(params.keyword).trim().toLowerCase();
    list = list.filter(
      (item) =>
        item.brand_name.toLowerCase().includes(kw) ||
        item.product_name.toLowerCase().includes(kw)
    );
  }

  return list;
}

/**
 * Mock：获取分类树
 * @param {number} delayMs
 */
export async function mockFetchCategoryTree(delayMs) {
  await mockDelay(delayMs);
  return JSON.parse(JSON.stringify(MOCK_CATEGORY_TREE));
}

/**
 * Mock：分页商品列表
 * @param {object} params
 * @param {number} delayMs
 */
export async function mockFetchProductList(params = {}, delayMs) {
  await mockDelay(delayMs);

  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 20));
  const filtered = filterMockProductList(params);
  const start = (page - 1) * pageSize;

  return {
    list: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
  };
}

/**
 * Mock：商品详情
 * @param {number|string} id
 * @param {number} delayMs
 */
export async function mockFetchProductDetail(id, delayMs) {
  await mockDelay(delayMs);

  const productId = Number(id);
  const detail = MOCK_PRODUCT_DETAILS[productId];
  if (!detail) {
    throw new Error("商品不存在");
  }
  return JSON.parse(JSON.stringify(detail));
}
