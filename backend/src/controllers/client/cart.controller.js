const { ErrorCode } = require("../../constants/errorCode");
const { success, fail } = require("../../utils/response");
const cartModel = require("../../models/cart.model");

/**
 * 购物车列表
 */
async function getList(req, res, next) {
  try {
    const list = await cartModel.findByUserId(req.user.id);
    success(res, list);
  } catch (err) {
    next(err);
  }
}

/**
 * 加入购物车
 */
async function addItem(req, res, next) {
  try {
    const productId = Number(req.body.product_id);
    const quantity = Number(req.body.quantity) || 1;

    if (!productId) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "product_id 无效",
      });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return fail(res, {
        code: ErrorCode.CART_QUANTITY_INVALID,
        msg: "quantity 必须为正整数",
      });
    }

    const item = await cartModel.addItem({
      user_id: req.user.id,
      product_id: productId,
      quantity,
    });
    success(res, item);
  } catch (err) {
    next(err);
  }
}

/**
 * 更新购物车数量
 */
async function updateItem(req, res, next) {
  try {
    const id = Number(req.params.id);
    const quantity = Number(req.body.quantity);

    if (!id) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "无效的购物车项 id",
      });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return fail(res, {
        code: ErrorCode.CART_QUANTITY_INVALID,
        msg: "quantity 必须为正整数",
      });
    }

    const existing = await cartModel.findById(id);
    if (!existing || existing.user_id !== req.user.id) {
      return fail(res, {
        code: ErrorCode.CART_ITEM_NOT_FOUND,
        msg: "购物车项不存在",
        httpStatus: 404,
      });
    }

    const updated = await cartModel.updateQuantity(id, quantity);
    success(res, updated);
  } catch (err) {
    next(err);
  }
}

/**
 * 删除购物车项
 */
async function removeItem(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "无效的购物车项 id",
      });
    }

    const existing = await cartModel.findById(id);
    if (!existing || existing.user_id !== req.user.id) {
      return fail(res, {
        code: ErrorCode.CART_ITEM_NOT_FOUND,
        msg: "购物车项不存在",
        httpStatus: 404,
      });
    }

    await cartModel.deleteById(id);
    success(res, null);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getList,
  addItem,
  updateItem,
  removeItem,
};
