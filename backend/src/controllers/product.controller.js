const categoryModel = require("../models/category.model");
const productModel = require("../models/product.model");

function sendOk(res, data) {
  res.json({ code: 0, data, message: "ok" });
}

function sendError(res, { code, message, httpStatus = 400 }) {
  res.status(httpStatus).json({ code, data: null, message });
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

async function getList(req, res, next) {
  try {
    const { status } = req.query;
    if (status !== undefined && status !== "") {
      const statusNum = Number(status);
      if (statusNum !== 0 && statusNum !== 1) {
        return sendError(res, { code: 41001, message: "status 必须为 0 或 1" });
      }
    }

    const data = await productModel.findList(req.query);
    sendOk(res, data);
  } catch (err) {
    next(err);
  }
}

async function getDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return sendError(res, { code: 41002, message: "无效的商品 id" });
    }

    const product = await productModel.findById(id);
    if (!product) {
      return sendError(res, {
        code: 40402,
        message: "商品不存在",
        httpStatus: 404,
      });
    }

    const skus = await productModel.findSkusByProductId(id);
    sendOk(res, { ...product, skus });
  } catch (err) {
    next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const { category_id, name, description, min_price, main_images } =
      req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return sendError(res, { code: 41003, message: "商品名称不能为空" });
    }
    if (name.trim().length > 200) {
      return sendError(res, { code: 41004, message: "商品名称不能超过 200 个字符" });
    }

    const categoryResult = await validateCategoryId(category_id);
    if (!categoryResult.ok) {
      return sendError(res, { code: 41005, message: categoryResult.message });
    }

    const priceResult = validateMinPrice(min_price);
    if (!priceResult.ok) {
      return sendError(res, { code: 41006, message: priceResult.message });
    }

    const imagesResult = validateMainImages(main_images);
    if (!imagesResult.ok) {
      return sendError(res, { code: 41007, message: imagesResult.message });
    }

    const created = await productModel.create({
      category_id: categoryResult.value,
      name: name.trim(),
      description:
        description === undefined || description === null
          ? null
          : String(description),
      min_price: priceResult.value,
      main_images: imagesResult.value,
    });
    sendOk(res, created);
  } catch (err) {
    next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return sendError(res, { code: 41002, message: "无效的商品 id" });
    }

    const existing = await productModel.findById(id);
    if (!existing) {
      return sendError(res, {
        code: 40402,
        message: "商品不存在",
        httpStatus: 404,
      });
    }

    const { category_id, name, description, min_price, main_images } =
      req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return sendError(res, { code: 41003, message: "商品名称不能为空" });
    }
    if (name.trim().length > 200) {
      return sendError(res, { code: 41004, message: "商品名称不能超过 200 个字符" });
    }

    const categoryResult = await validateCategoryId(category_id);
    if (!categoryResult.ok) {
      return sendError(res, { code: 41005, message: categoryResult.message });
    }

    const priceResult = validateMinPrice(min_price);
    if (!priceResult.ok) {
      return sendError(res, { code: 41006, message: priceResult.message });
    }

    const imagesResult = validateMainImages(main_images);
    if (!imagesResult.ok) {
      return sendError(res, { code: 41007, message: imagesResult.message });
    }

    const updated = await productModel.updateById(id, {
      category_id: categoryResult.value,
      name: name.trim(),
      description:
        description === undefined || description === null
          ? null
          : String(description),
      min_price: priceResult.value,
      main_images: imagesResult.value,
    });
    sendOk(res, updated);
  } catch (err) {
    next(err);
  }
}

async function updateProductStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return sendError(res, { code: 41002, message: "无效的商品 id" });
    }

    const existing = await productModel.findById(id);
    if (!existing) {
      return sendError(res, {
        code: 40402,
        message: "商品不存在",
        httpStatus: 404,
      });
    }

    const status = Number(req.body.status);
    if (status !== 0 && status !== 1) {
      return sendError(res, { code: 41001, message: "status 必须为 0 或 1" });
    }

    const updated = await productModel.updateStatus(id, status);
    sendOk(res, updated);
  } catch (err) {
    next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return sendError(res, { code: 41002, message: "无效的商品 id" });
    }

    const existing = await productModel.findById(id);
    if (!existing) {
      return sendError(res, {
        code: 40402,
        message: "商品不存在",
        httpStatus: 404,
      });
    }

    await productModel.deleteWithSkus(id);
    sendOk(res, null);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getList,
  getDetail,
  createProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
};
