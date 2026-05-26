const { ErrorCode } = require("../../constants/errorCode");
const { success, fail } = require("../../utils/response");
const categoryModel = require("../../models/category.model");
const productModel = require("../../models/product.model");
const skuModel = require("../../models/sku.model");

function buildTree(rows) {
  const level1 = rows.filter((r) => r.level === 1);
  const level2 = rows.filter((r) => r.level === 2);

  return level1.map((parent) => ({
    id: parent.id,
    parent_id: parent.parent_id,
    name: parent.name,
    level: parent.level,
    children: level2
      .filter((child) => child.parent_id === parent.id)
      .map((child) => ({
        id: child.id,
        parent_id: child.parent_id,
        name: child.name,
        level: child.level,
      })),
  }));
}

function validateMainImages(main_images) {
  if (main_images === undefined || main_images === null) {
    return { ok: true, value: [] };
  }
  if (!Array.isArray(main_images)) {
    return { ok: false, message: "main_images 必须为数组" };
  }
  if (!main_images.every((item) => typeof item === "string")) {
    return { ok: false, message: "main_images 元素必须为字符串 URL" };
  }
  return { ok: true, value: main_images };
}

function validateMinPrice(min_price) {
  const price = Number(min_price);
  if (!Number.isInteger(price) || price < 0) {
    return { ok: false, message: "min_price 必须为非负整数（单位：分）" };
  }
  return { ok: true, value: price };
}

async function validateCategoryId(category_id) {
  const id = Number(category_id);
  if (!id) {
    return { ok: false, message: "category_id 无效" };
  }
  const category = await categoryModel.findById(id);
  if (!category) {
    return { ok: false, message: "分类不存在" };
  }
  return { ok: true, value: id };
}

function validatePrice(price) {
  const value = Number(price);
  if (!Number.isInteger(value) || value < 0) {
    return { ok: false, message: "price 必须为非负整数（单位：分）" };
  }
  return { ok: true, value };
}

function validateStock(stock) {
  const value = Number(stock);
  if (!Number.isInteger(value) || value < 0) {
    return { ok: false, message: "stock 必须为非负整数" };
  }
  return { ok: true, value };
}

function validateAttributes(attributes) {
  if (attributes === undefined || attributes === null) {
    return { ok: true, value: {} };
  }
  if (
    typeof attributes !== "object" ||
    Array.isArray(attributes) ||
    attributes === null
  ) {
    return { ok: false, message: "attributes 必须为 JSON 对象" };
  }
  return { ok: true, value: attributes };
}

function validateSkuInput(sku, { requireStatus = false } = {}) {
  const attrsResult = validateAttributes(sku.attributes);
  if (!attrsResult.ok) return attrsResult;

  const priceResult = validatePrice(sku.price);
  if (!priceResult.ok) return priceResult;

  const stockResult = validateStock(sku.stock);
  if (!stockResult.ok) return stockResult;

  const isDefault = Number(sku.is_default) === 1 ? 1 : 0;

  let status = 1;
  if (sku.status !== undefined && sku.status !== null) {
    status = Number(sku.status);
    if (status !== 0 && status !== 1) {
      return { ok: false, message: "status 必须为 0 或 1" };
    }
  } else if (requireStatus) {
    return { ok: false, message: "status 不能为空" };
  }

  return {
    ok: true,
    value: {
      attributes: attrsResult.value,
      price: priceResult.value,
      stock: stockResult.value,
      sku_code:
        sku.sku_code === undefined || sku.sku_code === null
          ? null
          : String(sku.sku_code),
      is_default: isDefault,
      status,
    },
  };
}

// --- 分类 ---

async function getCategoryTree(req, res, next) {
  try {
    const rows = await categoryModel.findAll();
    success(res, buildTree(rows));
  } catch (err) {
    next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const { name, parent_id, level } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return fail(res, { code: ErrorCode.CATEGORY_NAME_EMPTY, msg: "分类名称不能为空" });
    }
    if (name.trim().length > 50) {
      return fail(res, { code: ErrorCode.CATEGORY_NAME_TOO_LONG, msg: "分类名称不能超过 50 个字符" });
    }

    const levelNum = Number(level);
    if (levelNum !== 1 && levelNum !== 2) {
      return fail(res, { code: ErrorCode.CATEGORY_LEVEL_INVALID, msg: "level 必须为 1 或 2" });
    }

    const parentId = Number(parent_id);
    if (levelNum === 1) {
      if (parentId !== 0) {
        return fail(res, { code: ErrorCode.CATEGORY_PARENT_INVALID, msg: "一级分类的 parent_id 必须为 0" });
      }
    } else {
      if (!parentId) {
        return fail(res, { code: ErrorCode.CATEGORY_PARENT_REQUIRED, msg: "二级分类必须指定有效的一级分类 parent_id" });
      }
      const parent = await categoryModel.findById(parentId);
      if (!parent || parent.level !== 1) {
        return fail(res, { code: ErrorCode.CATEGORY_PARENT_NOT_FOUND, msg: "parent_id 对应的一级分类不存在" });
      }
    }

    const created = await categoryModel.create({
      name: name.trim(),
      parent_id: levelNum === 1 ? 0 : parentId,
      level: levelNum,
    });
    success(res, created);
  } catch (err) {
    next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, { code: ErrorCode.CATEGORY_ID_INVALID, msg: "无效的分类 id" });
    }

    const { name } = req.body;
    if (!name || typeof name !== "string" || !name.trim()) {
      return fail(res, { code: ErrorCode.CATEGORY_NAME_EMPTY, msg: "分类名称不能为空" });
    }

    const existing = await categoryModel.findById(id);
    if (!existing) {
      return fail(res, { code: ErrorCode.CATEGORY_NOT_FOUND, msg: "分类不存在", httpStatus: 404 });
    }

    const updated = await categoryModel.updateName(id, name.trim());
    success(res, updated);
  } catch (err) {
    next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, { code: ErrorCode.CATEGORY_ID_INVALID, msg: "无效的分类 id" });
    }

    const existing = await categoryModel.findById(id);
    if (!existing) {
      return fail(res, { code: ErrorCode.CATEGORY_NOT_FOUND, msg: "分类不存在", httpStatus: 404 });
    }

    const productCount = await categoryModel.countProductsByCategoryId(id);
    if (productCount > 0) {
      return fail(res, { code: ErrorCode.CATEGORY_HAS_PRODUCTS, msg: "该分类下存在商品，无法删除" });
    }

    if (existing.level === 1) {
      const childCount = await categoryModel.countChildren(id);
      if (childCount > 0) {
        return fail(res, { code: ErrorCode.CATEGORY_HAS_CHILDREN, msg: "请先删除该分类下的子分类" });
      }
    }

    await categoryModel.deleteById(id);
    success(res, null);
  } catch (err) {
    next(err);
  }
}

// --- 商品 ---

async function getList(req, res, next) {
  try {
    const { status } = req.query;
    if (status !== undefined && status !== "") {
      const statusNum = Number(status);
      if (statusNum !== 0 && statusNum !== 1) {
        return fail(res, { code: ErrorCode.PRODUCT_STATUS_INVALID, msg: "status 必须为 0 或 1" });
      }
    }
    const data = await productModel.findList(req.query);
    success(res, data);
  } catch (err) {
    next(err);
  }
}

async function getDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, { code: ErrorCode.PRODUCT_ID_INVALID, msg: "无效的商品 id" });
    }

    const product = await productModel.findById(id);
    if (!product) {
      return fail(res, { code: ErrorCode.PRODUCT_NOT_FOUND, msg: "商品不存在", httpStatus: 404 });
    }

    const skus = await productModel.findSkusByProductId(id);
    success(res, { ...product, skus });
  } catch (err) {
    next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const { category_id, name, description, min_price, main_images } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return fail(res, { code: ErrorCode.PRODUCT_NAME_EMPTY, msg: "商品名称不能为空" });
    }

    const categoryResult = await validateCategoryId(category_id);
    if (!categoryResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_CATEGORY_INVALID, msg: categoryResult.message });
    }

    const priceResult = validateMinPrice(min_price);
    if (!priceResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_PRICE_INVALID, msg: priceResult.message });
    }

    const imagesResult = validateMainImages(main_images);
    if (!imagesResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_IMAGES_INVALID, msg: imagesResult.message });
    }

    const created = await productModel.create({
      category_id: categoryResult.value,
      name: name.trim(),
      description: description ?? null,
      min_price: priceResult.value,
      main_images: imagesResult.value,
    });
    success(res, created);
  } catch (err) {
    next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, { code: ErrorCode.PRODUCT_ID_INVALID, msg: "无效的商品 id" });
    }

    const existing = await productModel.findById(id);
    if (!existing) {
      return fail(res, { code: ErrorCode.PRODUCT_NOT_FOUND, msg: "商品不存在", httpStatus: 404 });
    }

    const { category_id, name, description, min_price, main_images } = req.body;
    const categoryResult = await validateCategoryId(category_id);
    if (!categoryResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_CATEGORY_INVALID, msg: categoryResult.message });
    }

    const priceResult = validateMinPrice(min_price);
    if (!priceResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_PRICE_INVALID, msg: priceResult.message });
    }

    const imagesResult = validateMainImages(main_images);
    if (!imagesResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_IMAGES_INVALID, msg: imagesResult.message });
    }

    const updated = await productModel.updateById(id, {
      category_id: categoryResult.value,
      name: String(name).trim(),
      description: description ?? null,
      min_price: priceResult.value,
      main_images: imagesResult.value,
    });
    success(res, updated);
  } catch (err) {
    next(err);
  }
}

async function updateProductStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const status = Number(req.body.status);
    if (!id) {
      return fail(res, { code: ErrorCode.PRODUCT_ID_INVALID, msg: "无效的商品 id" });
    }
    if (status !== 0 && status !== 1) {
      return fail(res, { code: ErrorCode.PRODUCT_STATUS_INVALID, msg: "status 必须为 0 或 1" });
    }

    const existing = await productModel.findById(id);
    if (!existing) {
      return fail(res, { code: ErrorCode.PRODUCT_NOT_FOUND, msg: "商品不存在", httpStatus: 404 });
    }

    const updated = await productModel.updateStatus(id, status);
    success(res, updated);
  } catch (err) {
    next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, { code: ErrorCode.PRODUCT_ID_INVALID, msg: "无效的商品 id" });
    }

    const existing = await productModel.findById(id);
    if (!existing) {
      return fail(res, { code: ErrorCode.PRODUCT_NOT_FOUND, msg: "商品不存在", httpStatus: 404 });
    }

    await productModel.deleteWithSkus(id);
    success(res, null);
  } catch (err) {
    next(err);
  }
}

// --- SKU ---

async function listSkusByProduct(req, res, next) {
  try {
    const productId = Number(req.params.productId);
    if (!productId) {
      return fail(res, { code: ErrorCode.SKU_PRODUCT_ID_INVALID, msg: "无效的商品 id" });
    }

    const product = await productModel.findById(productId);
    if (!product) {
      return fail(res, { code: ErrorCode.PRODUCT_NOT_FOUND, msg: "商品不存在", httpStatus: 404 });
    }

    const list = await skuModel.findByProductId(productId);
    success(res, list);
  } catch (err) {
    next(err);
  }
}

async function batchCreateSkus(req, res, next) {
  try {
    const productId = Number(req.params.productId);
    if (!productId) {
      return fail(res, { code: ErrorCode.SKU_PRODUCT_ID_INVALID, msg: "无效的商品 id" });
    }

    const product = await productModel.findById(productId);
    if (!product) {
      return fail(res, { code: ErrorCode.PRODUCT_NOT_FOUND, msg: "商品不存在", httpStatus: 404 });
    }

    const { skus } = req.body;
    if (!Array.isArray(skus) || skus.length === 0) {
      return fail(res, { code: ErrorCode.SKU_LIST_EMPTY, msg: "skus 必须为非空数组" });
    }

    const defaultCount = skus.filter((s) => Number(s.is_default) === 1).length;
    if (defaultCount > 1) {
      return fail(res, { code: ErrorCode.SKU_DEFAULT_DUPLICATE, msg: "同一商品只能有一个默认 SKU" });
    }

    const normalized = [];
    for (const sku of skus) {
      const result = validateSkuInput(sku);
      if (!result.ok) {
        return fail(res, { code: ErrorCode.SKU_VALIDATION_FAILED, msg: result.message });
      }
      normalized.push(result.value);
    }

    const created = await skuModel.batchCreate(productId, normalized);
    success(res, created);
  } catch (err) {
    next(err);
  }
}

async function updateSku(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, { code: ErrorCode.SKU_ID_INVALID, msg: "无效的 SKU id" });
    }

    const existing = await skuModel.findById(id);
    if (!existing) {
      return fail(res, { code: ErrorCode.SKU_NOT_FOUND, msg: "SKU 不存在", httpStatus: 404 });
    }

    const result = validateSkuInput(req.body, { requireStatus: true });
    if (!result.ok) {
      return fail(res, { code: ErrorCode.SKU_VALIDATION_FAILED, msg: result.message });
    }

    const updated = await skuModel.updateById(id, result.value);
    success(res, updated);
  } catch (err) {
    next(err);
  }
}

async function deleteSku(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, { code: ErrorCode.SKU_ID_INVALID, msg: "无效的 SKU id" });
    }

    const existing = await skuModel.findById(id);
    if (!existing) {
      return fail(res, { code: ErrorCode.SKU_NOT_FOUND, msg: "SKU 不存在", httpStatus: 404 });
    }

    const deleteResult = await skuModel.deleteById(id);
    if (deleteResult.forbidden) {
      return fail(res, { code: ErrorCode.SKU_DELETE_FORBIDDEN, msg: "该 SKU 是商品唯一规格，无法删除" });
    }

    success(res, null);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getCategoryTree,
  createCategory,
  updateCategory,
  deleteCategory,
  getList,
  getDetail,
  createProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
  listSkusByProduct,
  batchCreateSkus,
  updateSku,
  deleteSku,
};
