const { ErrorCode } = require("../../constants/errorCode");
const { success, fail } = require("../../utils/response");
const categoryModel = require("../../models/category.model");
const productModel = require("../../models/product.model");
const skuModel = require("../../models/sku.model");
const batchImportService = require("../../services/product-batch-import.service");
const batchDeleteService = require("../../services/product-batch-delete.service");
const templateService = require("../../services/product-batch-import-template.service");

function buildTree(rows) {
  const level1 = rows.filter((r) => r.level === 1);
  const level2 = rows.filter((r) => r.level === 2);

  return level1.map((parent) => ({
    id: parent.id,
    parent_id: parent.parent_id,
    name: parent.name,
    level: parent.level,
    attribute_schema: parent.attribute_schema ?? null,
    children: level2
      .filter((child) => child.parent_id === parent.id)
      .map((child) => ({
        id: child.id,
        parent_id: child.parent_id,
        name: child.name,
        level: child.level,
        attribute_schema: child.attribute_schema ?? null,
      })),
  }));
}

function validateAttributeSchema(attribute_schema) {
  if (attribute_schema === undefined || attribute_schema === null) {
    return { ok: true, value: undefined };
  }
  if (
    typeof attribute_schema !== "object" ||
    Array.isArray(attribute_schema)
  ) {
    return { ok: false, message: "attribute_schema 必须为 JSON 对象" };
  }
  if (
    attribute_schema.keys !== undefined &&
    (!Array.isArray(attribute_schema.keys) ||
      !attribute_schema.keys.every((key) => typeof key === "string"))
  ) {
    return { ok: false, message: "attribute_schema.keys 必须为字符串数组" };
  }
  return { ok: true, value: attribute_schema };
}

function rejectSchemaOnLevel1(level, body) {
  if (
    level === 1 &&
    Object.prototype.hasOwnProperty.call(body, "attribute_schema")
  ) {
    return { ok: false, message: "一级分类不支持设置规格模板" };
  }
  return { ok: true };
}

function extractAttributeKeysFromCategory(category) {
  const schemaKeys = category?.attribute_schema?.keys;
  return Array.isArray(schemaKeys) ? schemaKeys : [];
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

async function validateCategoryId(category_id) {
  const id = Number(category_id);
  if (!id) {
    return { ok: false, message: "category_id 无效" };
  }
  const category = await categoryModel.findById(id);
  if (!category) {
    return { ok: false, message: "分类不存在" };
  }
  return { ok: true, value: id, category };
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

function validateBrandAndProductName(brand_name, product_name) {
  if (!brand_name || typeof brand_name !== "string" || !brand_name.trim()) {
    return { ok: false, message: "品牌名不能为空" };
  }
  if (!product_name || typeof product_name !== "string" || !product_name.trim()) {
    return { ok: false, message: "商品名不能为空" };
  }
  return {
    ok: true,
    brand_name: brand_name.trim(),
    product_name: product_name.trim(),
  };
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

function validateSkuInput(sku, { requireStatus = false, skipAttributes = false } = {}) {
  let attributesValue;
  if (!skipAttributes) {
    const attrsResult = validateAttributes(sku.attributes);
    if (!attrsResult.ok) return attrsResult;
    attributesValue = attrsResult.value;
  }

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

  const value = {
    price: priceResult.value,
    stock: stockResult.value,
    sku_code:
      sku.sku_code === undefined || sku.sku_code === null
        ? null
        : String(sku.sku_code),
    is_default: isDefault,
    status,
  };

  if (!skipAttributes) {
    value.attributes = attributesValue;
  }

  return { ok: true, value };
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
    const { name, parent_id, level, attribute_schema } = req.body;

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

    const schemaOnLevel1Result = rejectSchemaOnLevel1(levelNum, req.body);
    if (!schemaOnLevel1Result.ok) {
      return fail(res, { code: ErrorCode.PARAM_INVALID, msg: schemaOnLevel1Result.message });
    }

    let schemaValue = null;
    if (levelNum === 2) {
      const schemaResult = validateAttributeSchema(attribute_schema);
      if (!schemaResult.ok) {
        return fail(res, { code: ErrorCode.PARAM_INVALID, msg: schemaResult.message });
      }
      schemaValue = schemaResult.value ?? null;
    }

    const created = await categoryModel.create({
      name: name.trim(),
      parent_id: levelNum === 1 ? 0 : parentId,
      level: levelNum,
      attribute_schema: schemaValue,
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

    const { name, attribute_schema } = req.body;
    if (!name || typeof name !== "string" || !name.trim()) {
      return fail(res, { code: ErrorCode.CATEGORY_NAME_EMPTY, msg: "分类名称不能为空" });
    }

    const existing = await categoryModel.findById(id);
    if (!existing) {
      return fail(res, { code: ErrorCode.CATEGORY_NOT_FOUND, msg: "分类不存在", httpStatus: 404 });
    }

    const updateData = { name: name.trim() };
    if (Object.prototype.hasOwnProperty.call(req.body, "attribute_schema")) {
      const schemaOnLevel1Result = rejectSchemaOnLevel1(existing.level, req.body);
      if (!schemaOnLevel1Result.ok) {
        return fail(res, { code: ErrorCode.PARAM_INVALID, msg: schemaOnLevel1Result.message });
      }

      const schemaResult = validateAttributeSchema(attribute_schema);
      if (!schemaResult.ok) {
        return fail(res, { code: ErrorCode.PARAM_INVALID, msg: schemaResult.message });
      }
      updateData.attribute_schema = schemaResult.value ?? null;
    }

    const updated = await categoryModel.update(id, updateData);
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

    const product = await productModel.findDetailById(id);
    if (!product) {
      return fail(res, { code: ErrorCode.PRODUCT_NOT_FOUND, msg: "商品不存在", httpStatus: 404 });
    }

    success(res, product);
  } catch (err) {
    next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const { category_id, brand_name, product_name, description, main_images } = req.body;

    const nameResult = validateBrandAndProductName(brand_name, product_name);
    if (!nameResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_NAME_EMPTY, msg: nameResult.message });
    }

    const categoryResult = await validateCategoryId(category_id);
    if (!categoryResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_CATEGORY_INVALID, msg: categoryResult.message });
    }

    const imagesResult = validateMainImages(main_images);
    if (!imagesResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_IMAGES_INVALID, msg: imagesResult.message });
    }

    const created = await productModel.create({
      category_id: categoryResult.value,
      brand_name: nameResult.brand_name,
      product_name: nameResult.product_name,
      description: description ?? null,
      main_images: imagesResult.value,
      attribute_keys: extractAttributeKeysFromCategory(categoryResult.category),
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

    const { category_id, brand_name, product_name, description, main_images } = req.body;

    const nameResult = validateBrandAndProductName(brand_name, product_name);
    if (!nameResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_NAME_EMPTY, msg: nameResult.message });
    }

    const categoryResult = await validateCategoryId(category_id);
    if (!categoryResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_CATEGORY_INVALID, msg: categoryResult.message });
    }

    const imagesResult = validateMainImages(main_images);
    if (!imagesResult.ok) {
      return fail(res, { code: ErrorCode.PRODUCT_IMAGES_INVALID, msg: imagesResult.message });
    }

    const updated = await productModel.updateById(id, {
      category_id: categoryResult.value,
      brand_name: nameResult.brand_name,
      product_name: nameResult.product_name,
      description: description ?? null,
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

/**
 * 批量删除商品（部分成功模型，HTTP 始终 200）。
 *
 * 请求体：{ ids: number[], cascade?: boolean }
 * - cascade=false（默认，保护模式）：商品下存在 SKU 时拒绝删除
 * - cascade=true（级联模式）：同时删除商品及其全部 SKU
 */
async function batchDeleteProducts(req, res, next) {
  try {
    const { ids, cascade } = req.body;

    if (!Array.isArray(ids)) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "ids 必须为数组",
      });
    }

    if (ids.length === 0) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "ids 不能为空",
      });
    }

    const cascadeMode =
      cascade === true || cascade === "true" || cascade === 1 || cascade === "1";

    const data = await batchDeleteService.batchDelete({
      ids,
      cascade: cascadeMode,
    });

    // 部分成功：无论成功/失败比例如何，均返回 200
    success(res, data);
  } catch (err) {
    next(err);
  }
}

async function downloadImportTemplate(req, res, next) {
  try {
    const categoryId = Number(req.query.category_id);
    if (!categoryId) {
      return fail(res, {
        code: ErrorCode.PRODUCT_CATEGORY_INVALID,
        msg: "category_id 无效",
      });
    }

    const category = await categoryModel.findById(categoryId);
    if (!category) {
      return fail(res, {
        code: ErrorCode.CATEGORY_NOT_FOUND,
        msg: "分类不存在",
        httpStatus: 404,
      });
    }

    const { buffer, filename } = await templateService.generateTemplate(category);

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      templateService.buildContentDisposition(filename)
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}

async function batchImport(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      return fail(res, {
        code: ErrorCode.UPLOAD_FILE_REQUIRED,
        msg: "请上传 Excel 文件",
      });
    }

    const categoryId = Number(req.body.category_id);
    if (!categoryId) {
      return fail(res, {
        code: ErrorCode.PRODUCT_CATEGORY_INVALID,
        msg: "category_id 无效",
      });
    }

    const category = await categoryModel.findById(categoryId);
    if (!category) {
      return fail(res, {
        code: ErrorCode.PRODUCT_CATEGORY_INVALID,
        msg: "分类不存在",
      });
    }

    const data = await batchImportService.processImport({
      fileBuffer: req.file.buffer,
      category,
    });

    success(res, data);
  } catch (err) {
    if (
      err.message &&
      (err.message.includes("Excel") ||
        err.message.includes("缺少必要列") ||
        err.message.includes("缺少固有规格列") ||
        err.message.includes("无有效数据行"))
    ) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: err.message,
      });
    }
    next(err);
  }
}

function validateImages(images) {
  if (images === undefined || images === null) {
    return { ok: true, value: [] };
  }
  if (!Array.isArray(images)) {
    return { ok: false, message: "images 必须为数组" };
  }
  if (!images.every((item) => typeof item === "string")) {
    return { ok: false, message: "images 元素必须为字符串 URL" };
  }
  return { ok: true, value: images };
}

// --- SKU ---

async function createSku(req, res, next) {
  try {
    const { product_id, price, stock, sku_code, images, attributes } = req.body;

    const productId = Number(product_id);
    if (!productId) {
      return fail(res, { code: ErrorCode.SKU_PRODUCT_ID_INVALID, msg: "无效的商品 id" });
    }

    const product = await productModel.findById(productId);
    if (!product) {
      return fail(res, { code: ErrorCode.PRODUCT_NOT_FOUND, msg: "商品不存在", httpStatus: 404 });
    }

    const category = await categoryModel.findById(product.category_id);
    const schemaKeys = category?.attribute_schema?.keys ?? [];
    const attrsResult = skuModel.validateAttributesAgainstSchema(
      schemaKeys,
      attributes
    );
    if (!attrsResult.ok) {
      return fail(res, { code: ErrorCode.SKU_VALIDATION_FAILED, msg: attrsResult.message });
    }

    const priceResult = validatePrice(price);
    if (!priceResult.ok) {
      return fail(res, { code: ErrorCode.SKU_VALIDATION_FAILED, msg: priceResult.message });
    }

    const stockResult = validateStock(stock);
    if (!stockResult.ok) {
      return fail(res, { code: ErrorCode.SKU_VALIDATION_FAILED, msg: stockResult.message });
    }

    const imagesResult = validateImages(images);
    if (!imagesResult.ok) {
      return fail(res, { code: ErrorCode.SKU_VALIDATION_FAILED, msg: imagesResult.message });
    }

    const attributesHash = skuModel.computeAttributesHash(attrsResult.value);

    const created = await skuModel.create({
      product_id: productId,
      attributes: attrsResult.value,
      attributes_hash: attributesHash,
      price: priceResult.value,
      stock: stockResult.value,
      sku_code:
        sku_code === undefined || sku_code === null ? null : String(sku_code),
      images: imagesResult.value,
    });

    res.status(201).json({ code: ErrorCode.OK, msg: "success", data: created });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return fail(res, { code: ErrorCode.SKU_VALIDATION_FAILED, msg: "该规格组合已存在" });
    }
    next(err);
  }
}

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

/**
 * B 端 SKU 分页列表
 * GET /api/skus
 */
async function listSkus(req, res, next) {
  try {
    const data = await skuModel.findAdminList(req.query);
    success(res, data);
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

    if ("attributes" in req.body) {
      return res.status(400).json({ error: "规格属性不可修改，请删除后重新创建" });
    }

    const result = validateSkuInput(req.body, { requireStatus: true, skipAttributes: true });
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
  batchDeleteProducts,
  downloadImportTemplate,
  batchImport,
  createSku,
  listSkus,
  listSkusByProduct,
  batchCreateSkus,
  updateSku,
  deleteSku,
};
