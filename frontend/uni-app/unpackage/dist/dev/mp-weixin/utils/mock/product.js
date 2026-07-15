"use strict";
const utils_mock_generateSkus = require("./generate-skus.js");
const MOCK_PRODUCT_LIST = [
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
    status: 1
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
    status: 1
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
    status: 1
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
    status: 1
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
    status: 1
  }
];
const { skusByProductId: MOCK_SKUS_BY_PRODUCT_ID } = utils_mock_generateSkus.generateSkusForProducts(
  MOCK_PRODUCT_LIST
);
const MOCK_PRODUCT_DETAIL_EXTRA = {
  1: {
    description: "A18 Pro 芯片，性能与能效再跃升。\n\n钛金属机身，更轻更坚固。Pro 级摄像系统，记录每一刻精彩。",
    cover_images: ["https://picsum.photos/seed/iphone16pro/800/800"],
    detail_images: ["https://picsum.photos/seed/iphone16pro-detail/800/600"],
    service_phone: "400-666-8800",
    shipping_hours: 48
  },
  2: {
    description: "A18 芯片，出色能效，灵动岛设计。",
    cover_images: ["https://picsum.photos/seed/iphone16/800/800"],
    detail_images: ["https://picsum.photos/seed/iphone16-detail/800/600"],
    service_phone: "400-666-8800",
    shipping_hours: 24
  },
  3: {
    description: "骁龙 8 至尊版，2 亿像素主摄。",
    cover_images: ["https://picsum.photos/seed/galaxys25/800/800"],
    detail_images: ["https://picsum.photos/seed/galaxys25-detail/800/600"],
    service_phone: "400-888-9999",
    shipping_hours: 48
  },
  4: {
    description: "M4 芯片，Ultra Retina XDR 显示屏。",
    cover_images: ["https://picsum.photos/seed/ipadpro/800/800"],
    detail_images: ["https://picsum.photos/seed/ipadpro-detail/800/600"],
    service_phone: "400-666-8800",
    shipping_hours: 48
  },
  5: {
    description: "主动降噪，通透模式，自适应音频。",
    cover_images: ["https://picsum.photos/seed/airpods/800/800"],
    detail_images: ["https://picsum.photos/seed/airpods-detail/800/500"],
    service_phone: "400-666-8800",
    shipping_hours: 24
  }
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
      min_price: skus.length ? Math.min(...skus.map((sku) => Number(sku.price) || 0)) : product.min_price,
      skus
    };
  });
  return details;
}
buildMockProductDetails();
