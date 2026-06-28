import request from "@/utils/request.js";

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

/**
 * 获取商品分类树
 * @returns {Promise<Array>}
 */
export function fetchCategoryTree() {
  // TODO: mock
  const mockData = [
    {
      id: 1,
      parent_id: 0,
      name: "手机",
      level: 1,
      children: [
        {
          id: 11,
          parent_id: 1,
          name: "Apple",
          level: 2,
          attribute_schema: [
            { key: "存储容量", values: ["128GB", "256GB", "512GB", "1TB"] },
            { key: "机身颜色", values: ["黑色钛金属", "白色钛金属", "原色钛金属", "沙漠色钛金属"] },
            { key: "版本", values: ["标准版", "Pro", "Pro Max"] },
          ],
        },
        {
          id: 12,
          parent_id: 1,
          name: "Samsung",
          level: 2,
          attribute_schema: [
            { key: "存储容量", values: ["256GB", "512GB", "1TB"] },
            { key: "机身颜色", values: ["钛灰", "钛黑", "钛紫", "钛黄"] },
          ],
        },
        {
          id: 13,
          parent_id: 1,
          name: "Huawei",
          level: 2,
          attribute_schema: [
            { key: "存储容量", values: ["256GB", "512GB", "1TB"] },
            { key: "机身颜色", values: ["曜金黑", "雪域白", "云杉绿"] },
          ],
        },
        {
          id: 14,
          parent_id: 1,
          name: "Xiaomi",
          level: 2,
          attribute_schema: [
            { key: "存储容量", values: ["256GB", "512GB", "1TB"] },
            { key: "机身颜色", values: ["黑色", "白色", "蓝色", "绿色"] },
          ],
        },
      ],
    },
    {
      id: 2,
      parent_id: 0,
      name: "平板",
      level: 1,
      children: [
        {
          id: 21,
          parent_id: 2,
          name: "Apple",
          level: 2,
          attribute_schema: [
            { key: "存储容量", values: ["128GB", "256GB", "512GB", "1TB"] },
            { key: "连接方式", values: ["Wi-Fi", "Wi-Fi + 蜂窝"] },
            { key: "机身颜色", values: ["深空灰", "银色", "蓝色"] },
          ],
        },
        {
          id: 22,
          parent_id: 2,
          name: "Huawei",
          level: 2,
          attribute_schema: [
            { key: "存储容量", values: ["128GB", "256GB", "512GB"] },
            { key: "屏幕尺寸", values: ["11英寸", "13.2英寸"] },
            { key: "机身颜色", values: ["曜石黑", "海岛蓝", "冰霜银"] },
          ],
        },
        {
          id: 23,
          parent_id: 2,
          name: "Samsung",
          level: 2,
          attribute_schema: [
            { key: "存储容量", values: ["128GB", "256GB", "512GB"] },
            { key: "屏幕尺寸", values: ["11英寸", "12.4英寸"] },
            { key: "机身颜色", values: ["石墨色", "粉紫", "银灰"] },
          ],
        },
      ],
    },
    {
      id: 3,
      parent_id: 0,
      name: "配件",
      level: 1,
      children: [
        {
          id: 31,
          parent_id: 3,
          name: "耳机",
          level: 2,
          attribute_schema: [
            { key: "佩戴方式", values: ["入耳式", "头戴式", "耳夹式"] },
            { key: "颜色", values: ["白色", "黑色", "蓝色"] },
            { key: "降噪", values: ["主动降噪", "通透模式", "标准模式"] },
          ],
        },
        {
          id: 32,
          parent_id: 3,
          name: "充电器",
          level: 2,
          attribute_schema: [
            { key: "功率", values: ["20W", "30W", "45W", "65W"] },
            { key: "接口类型", values: ["USB-C", "Lightning", "MagSafe"] },
            { key: "颜色", values: ["白色", "黑色"] },
          ],
        },
        {
          id: 33,
          parent_id: 3,
          name: "保护壳",
          level: 2,
          attribute_schema: [
            { key: "适用机型", values: ["iPhone 16", "iPhone 16 Pro", "iPad Pro"] },
            { key: "材质", values: ["硅胶", "皮革", "透明", "凯夫拉"] },
            { key: "颜色", values: ["黑色", "透明", "蓝色", "粉色"] },
          ],
        },
      ],
    },
  ];
  return Promise.resolve(mockData);

  // TODO: 接口就绪后取消注释
  // return request({
  //   url: "/api/products/categories/tree",
  //   method: "GET",
  //   skipAuth: true,
  // }).then(unwrap);
}

/**
 * 分页获取商品列表
 * @param {{ category_id?: number, keyword?: string, page?: number, pageSize?: number }} params
 */
export function fetchProductList(params = {}) {
  // TODO: mock
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 20));

  const allProducts = [
    {
      id: 1,
      category_id: 11,
      brand_name: "Apple",
      product_name: "iPhone 16 Pro",
      min_price: 899900,
      main_images: ["https://picsum.photos/seed/iphone16pro/400/400"],
      attributes: { 存储容量: "256GB", 机身颜色: "黑色钛金属", 版本: "Pro" },
      status: 1,
    },
    {
      id: 2,
      category_id: 11,
      brand_name: "Apple",
      product_name: "iPhone 16",
      min_price: 599900,
      main_images: ["https://picsum.photos/seed/iphone16/400/400"],
      attributes: { 存储容量: "128GB", 机身颜色: "白色钛金属", 版本: "标准版" },
      status: 1,
    },
    {
      id: 3,
      category_id: 12,
      brand_name: "Samsung",
      product_name: "Galaxy S25 Ultra",
      min_price: 969900,
      main_images: ["https://picsum.photos/seed/galaxys25/400/400"],
      attributes: { 存储容量: "512GB", 机身颜色: "钛黑" },
      status: 1,
    },
    {
      id: 4,
      category_id: 13,
      brand_name: "Huawei",
      product_name: "Mate 70 Pro",
      min_price: 649900,
      main_images: ["https://picsum.photos/seed/mate70/400/400"],
      attributes: { 存储容量: "256GB", 机身颜色: "曜金黑" },
      status: 1,
    },
    {
      id: 5,
      category_id: 14,
      brand_name: "Xiaomi",
      product_name: "小米 15 Ultra",
      min_price: 549900,
      main_images: ["https://picsum.photos/seed/mi15ultra/400/400"],
      attributes: { 存储容量: "512GB", 机身颜色: "蓝色" },
      status: 1,
    },
    {
      id: 6,
      category_id: 21,
      brand_name: "Apple",
      product_name: "iPad Pro 13",
      min_price: 999900,
      main_images: ["https://picsum.photos/seed/ipadpro/400/400"],
      attributes: { 存储容量: "256GB", 连接方式: "Wi-Fi", 机身颜色: "深空灰" },
      status: 1,
    },
    {
      id: 7,
      category_id: 31,
      brand_name: "Apple",
      product_name: "AirPods Pro 2",
      min_price: 189900,
      main_images: ["https://picsum.photos/seed/airpods/400/400"],
      attributes: { 佩戴方式: "入耳式", 颜色: "白色", 降噪: "主动降噪" },
      status: 1,
    },
  ];

  const parentChildMap = {
    1: [11, 12, 13, 14],
    2: [21, 22, 23],
    3: [31, 32, 33],
  };

  let filtered = allProducts;
  if (params.category_id != null && params.category_id !== "") {
    const categoryId = Number(params.category_id);
    const childIds = parentChildMap[categoryId];
    if (childIds) {
      filtered = filtered.filter((item) => childIds.includes(item.category_id));
    } else {
      filtered = filtered.filter((item) => item.category_id === categoryId);
    }
  }
  if (params.keyword) {
    const kw = String(params.keyword).trim().toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.brand_name.toLowerCase().includes(kw) ||
        item.product_name.toLowerCase().includes(kw)
    );
  }

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const list = filtered.slice(start, start + pageSize);

  const mockData = {
    list,
    total,
    page,
    pageSize,
  };
  return Promise.resolve(mockData);

  // TODO: 接口就绪后取消注释
  // return request({
  //   url: "/api/products",
  //   method: "GET",
  //   data: params,
  //   skipAuth: true,
  // }).then(unwrap);
}
