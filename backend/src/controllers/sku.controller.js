const productModel = require("../models/product.model");
const skuModel = require("../models/sku.model");

function sendOk(res, data) {
  res.json({ code: 0, data, message: "ok" });
}

function sendError(res, { code, message, httpStatus = 400 }) {
  res.status(httpStatus).json({ code, data: null, message });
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

function validateIsDefault(is_default) {
  const value = Number(is_default) === 1 ? 1 : 0;
  return { ok: true, value };
}

function validateStatus(status, { required = false } = {}) {
  if (status === undefined || status === null) {
    if (required) {
      return { ok: false, message: "status 不能为空" };
    }
    return { ok: true, value: 1 };
  }
  const value = Number(status);
  if (value !== 0 && value !== 1) {
    return { ok: false, message: "status 必须为 0 或 1" };
  }
  return { ok: true, value };
}

function validateSkuInput(sku, { requireStatus = false } = {}) {
  const attrsResult = validateAttributes(sku.attributes);
  if (!attrsResult.ok) {
    return attrsResult;
  }

  const priceResult = validatePrice(sku.price);
  if (!priceResult.ok) {
    return priceResult;
  }

  const stockResult = validateStock(sku.stock);
  if (!stockResult.ok) {
    return stockResult;
  }

  const defaultResult = validateIsDefault(sku.is_default);
  if (!defaultResult.ok) {
    return defaultResult;
  }

  const statusResult = validateStatus(sku.status, {
    required: requireStatus,
  });
  if (!statusResult.ok) {
    return statusResult;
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
      is_default: defaultResult.value,
      status: statusResult.value,
    },
  };
}

async function batchCreate(req, res, next) {
  try {
    const productId = Number(req.params.productId);
    if (!productId) {
      return sendError(res, { code: 42001, message: "无效的商品 id" });
    }

    const product = await productModel.findById(productId);
    if (!product) {
      return sendError(res, {
        code: 40402,
        message: "商品不存在",
        httpStatus: 404,
      });
    }

    const { skus } = req.body;
    if (!Array.isArray(skus) || skus.length === 0) {
      return sendError(res, {
        code: 42002,
        message: "skus 必须为非空数组",
      });
    }

    const defaultCount = skus.filter((s) => Number(s.is_default) === 1).length;
    if (defaultCount > 1) {
      return sendError(res, {
        code: 42003,
        message: "同一商品只能有一个默认 SKU（is_default=1）",
      });
    }

    const normalized = [];
    for (const sku of skus) {
      const result = validateSkuInput(sku);
      if (!result.ok) {
        return sendError(res, { code: 42004, message: result.message });
      }
      normalized.push(result.value);
    }

    const created = await skuModel.batchCreate(productId, normalized);
    sendOk(res, created);
  } catch (err) {
    next(err);
  }
}

async function listByProduct(req, res, next) {
  try {
    const productId = Number(req.params.productId);
    if (!productId) {
      return sendError(res, { code: 42001, message: "无效的商品 id" });
    }

    const product = await productModel.findById(productId);
    if (!product) {
      return sendError(res, {
        code: 40402,
        message: "商品不存在",
        httpStatus: 404,
      });
    }

    const list = await skuModel.findByProductId(productId);
    sendOk(res, list);
  } catch (err) {
    next(err);
  }
}

async function updateSku(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return sendError(res, { code: 42005, message: "无效的 SKU id" });
    }

    const existing = await skuModel.findById(id);
    if (!existing) {
      return sendError(res, {
        code: 40403,
        message: "SKU 不存在",
        httpStatus: 404,
      });
    }

    const result = validateSkuInput(req.body, { requireStatus: true });
    if (!result.ok) {
      return sendError(res, { code: 42004, message: result.message });
    }

    const updated = await skuModel.updateById(id, result.value);
    sendOk(res, updated);
  } catch (err) {
    next(err);
  }
}

async function deleteSku(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return sendError(res, { code: 42005, message: "无效的 SKU id" });
    }

    const existing = await skuModel.findById(id);
    if (!existing) {
      return sendError(res, {
        code: 40403,
        message: "SKU 不存在",
        httpStatus: 404,
      });
    }

    const deleteResult = await skuModel.deleteById(id);
    if (deleteResult.forbidden) {
      return sendError(res, {
        code: 42006,
        message: "该 SKU 是商品唯一规格，无法删除",
      });
    }

    sendOk(res, null);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  batchCreate,
  listByProduct,
  updateSku,
  deleteSku,
};
