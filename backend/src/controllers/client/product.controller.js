const { ErrorCode } = require("../../constants/errorCode");
const { success, fail } = require("../../utils/response");
const categoryModel = require("../../models/category.model");
const productModel = require("../../models/product.model");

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

/**
 * 分类树（C 端公开）
 */
async function getCategoryTree(req, res, next) {
  try {
    const rows = await categoryModel.findAll();
    success(res, buildTree(rows));
  } catch (err) {
    next(err);
  }
}

/**
 * 商品列表（C 端默认只展示上架商品 status=1）
 */
async function getList(req, res, next) {
  try {
    const query = { ...req.query };
    if (query.status === undefined || query.status === "") {
      query.status = "1";
    }

    const statusNum = Number(query.status);
    if (statusNum !== 0 && statusNum !== 1) {
      return fail(res, {
        code: ErrorCode.PRODUCT_STATUS_INVALID,
        msg: "status 必须为 0 或 1",
      });
    }

    const data = await productModel.findList(query);
    success(res, data);
  } catch (err) {
    next(err);
  }
}

/**
 * 商品详情（含 SKU，C 端公开）
 */
async function getDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, {
        code: ErrorCode.PRODUCT_ID_INVALID,
        msg: "无效的商品 id",
      });
    }

    const product = await productModel.findDetailById(id);
    if (!product) {
      return fail(res, {
        code: ErrorCode.PRODUCT_NOT_FOUND,
        msg: "商品不存在",
        httpStatus: 404,
      });
    }

    success(res, product);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getCategoryTree,
  getList,
  getDetail,
};
