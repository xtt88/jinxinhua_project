"use strict";
require("../../common/vendor.js");
function fetchCategoryTree() {
  const mockData = [
    {
      id: 1,
      parent_id: 0,
      name: "手机",
      level: 1,
      children: [
        { id: 101, parent_id: 1, name: "Apple", level: 2 },
        { id: 102, parent_id: 1, name: "Samsung", level: 2 },
        { id: 103, parent_id: 1, name: "Huawei", level: 2 },
        { id: 104, parent_id: 1, name: "Xiaomi", level: 2 }
      ]
    },
    {
      id: 2,
      parent_id: 0,
      name: "平板",
      level: 1,
      children: [
        { id: 201, parent_id: 2, name: "Apple", level: 2 },
        { id: 202, parent_id: 2, name: "Samsung", level: 2 },
        { id: 203, parent_id: 2, name: "Huawei", level: 2 }
      ]
    },
    {
      id: 3,
      parent_id: 0,
      name: "配件",
      level: 1,
      children: [
        { id: 301, parent_id: 3, name: "Apple", level: 2 },
        { id: 302, parent_id: 3, name: "Anker", level: 2 },
        { id: 303, parent_id: 3, name: "Belkin", level: 2 },
        { id: 304, parent_id: 3, name: "Baseus", level: 2 }
      ]
    }
  ];
  return Promise.resolve(mockData);
}
function fetchProductList(params = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize) || 20));
  const allProducts = [
    {
      id: 1,
      category_id: 101,
      brand_name: "Apple",
      product_name: "iPhone 16 Pro",
      min_price: 899900,
      main_images: ["https://picsum.photos/seed/iphone16pro/400/400"],
      status: 1
    },
    {
      id: 2,
      category_id: 101,
      brand_name: "Apple",
      product_name: "iPhone 16",
      min_price: 599900,
      main_images: ["https://picsum.photos/seed/iphone16/400/400"],
      status: 1
    },
    {
      id: 3,
      category_id: 102,
      brand_name: "Samsung",
      product_name: "Galaxy S25 Ultra",
      min_price: 969900,
      main_images: ["https://picsum.photos/seed/galaxys25/400/400"],
      status: 1
    },
    {
      id: 4,
      category_id: 103,
      brand_name: "Huawei",
      product_name: "Mate 70 Pro",
      min_price: 649900,
      main_images: ["https://picsum.photos/seed/mate70/400/400"],
      status: 1
    },
    {
      id: 5,
      category_id: 201,
      brand_name: "Apple",
      product_name: "iPad Pro 13",
      min_price: 999900,
      main_images: ["https://picsum.photos/seed/ipadpro/400/400"],
      status: 1
    },
    {
      id: 6,
      category_id: 301,
      brand_name: "Apple",
      product_name: "AirPods Pro 2",
      min_price: 189900,
      main_images: ["https://picsum.photos/seed/airpods/400/400"],
      status: 1
    }
  ];
  let filtered = allProducts;
  if (params.category_id != null && params.category_id !== "") {
    const categoryId = Number(params.category_id);
    filtered = filtered.filter((item) => item.category_id === categoryId);
  }
  if (params.keyword) {
    const kw = String(params.keyword).trim().toLowerCase();
    filtered = filtered.filter(
      (item) => item.brand_name.toLowerCase().includes(kw) || item.product_name.toLowerCase().includes(kw)
    );
  }
  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const list = filtered.slice(start, start + pageSize);
  const mockData = {
    list,
    total,
    page,
    pageSize
  };
  return Promise.resolve(mockData);
}
exports.fetchCategoryTree = fetchCategoryTree;
exports.fetchProductList = fetchProductList;
//# sourceMappingURL=../../../.sourcemap/mp-weixin/utils/services/product.js.map
