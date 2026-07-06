"use strict";
const SKU_TEMPLATES_BY_PRODUCT = {
  1: [
    {
      attributes: { 存储容量: "256GB", 机身颜色: "黑色钛金属", 版本: "Pro" },
      price: 899900,
      stock: 50,
      imageSeed: "sku-iphone16pro-256-black"
    },
    {
      attributes: { 存储容量: "512GB", 机身颜色: "白色钛金属", 版本: "Pro" },
      price: 999900,
      stock: 30,
      imageSeed: "sku-iphone16pro-512-white"
    },
    {
      attributes: { 存储容量: "256GB", 机身颜色: "原色钛金属", 版本: "Pro" },
      price: 899900,
      stock: 0,
      imageSeed: "sku-iphone16pro-256-natural"
    }
  ],
  2: [
    {
      attributes: { 存储容量: "128GB", 机身颜色: "白色钛金属", 版本: "标准版" },
      price: 599900,
      stock: 80,
      imageSeed: "sku-iphone16-128-white"
    },
    {
      attributes: { 存储容量: "256GB", 机身颜色: "黑色钛金属", 版本: "标准版" },
      price: 699900,
      stock: 45,
      imageSeed: "sku-iphone16-256-black"
    }
  ],
  3: [
    {
      attributes: { 存储容量: "512GB", 机身颜色: "钛黑" },
      price: 969900,
      stock: 25,
      imageSeed: "sku-s25-512-black"
    },
    {
      attributes: { 存储容量: "1TB", 机身颜色: "钛灰" },
      price: 1099900,
      stock: 8,
      imageSeed: "sku-s25-1tb-gray"
    }
  ],
  4: [
    {
      attributes: { 存储容量: "256GB", 连接方式: "Wi-Fi", 机身颜色: "深空灰" },
      price: 999900,
      stock: 15,
      imageSeed: "sku-ipadpro-256-gray"
    },
    {
      attributes: { 存储容量: "512GB", 连接方式: "Wi-Fi + 蜂窝", 机身颜色: "银色" },
      price: 1199900,
      stock: 0,
      imageSeed: "sku-ipadpro-512-silver"
    }
  ],
  5: [
    {
      attributes: { 佩戴方式: "入耳式", 颜色: "白色" },
      price: 189900,
      stock: 100,
      imageSeed: "sku-airpods-white"
    },
    {
      attributes: { 佩戴方式: "入耳式", 颜色: "黑色" },
      price: 189900,
      stock: 12,
      imageSeed: "sku-airpods-black"
    }
  ]
};
function buildDefaultSkuTemplate(product) {
  const attrs = product.attributes && typeof product.attributes === "object" ? product.attributes : {};
  return [
    {
      attributes: attrs,
      price: Number(product.min_price) || 0,
      stock: 10,
      imageSeed: `sku-product-${product.id}-default`
    }
  ];
}
function generateSkusForProducts(products, options = {}) {
  let nextSkuId = Number(options.startId) || 1001;
  const skusByProductId = {};
  const allSkus = [];
  (Array.isArray(products) ? products : []).forEach((product) => {
    const productId = Number(product.id);
    if (!productId)
      return;
    const templates = SKU_TEMPLATES_BY_PRODUCT[productId] || buildDefaultSkuTemplate(product);
    const skus = templates.map((template) => {
      const sku = {
        id: nextSkuId,
        product_id: productId,
        price: template.price,
        stock: template.stock,
        images: [`https://picsum.photos/seed/${template.imageSeed}/800/800`],
        attributes: { ...template.attributes }
      };
      nextSkuId += 1;
      allSkus.push(sku);
      return sku;
    });
    skusByProductId[productId] = skus;
  });
  return {
    skusByProductId,
    allSkus,
    nextSkuId
  };
}
exports.generateSkusForProducts = generateSkusForProducts;
