const { ErrorCode } = require("../../constants/errorCode");
const { OrderStatus } = require("../../constants/orderStatus");
const { success, fail } = require("../../utils/response");
const orderModel = require("../../models/order.model");

/**
 * 订单列表（B 端）
 */
async function getList(req, res, next) {
  try {
    const data = await orderModel.findList(req.query);
    success(res, data);
  } catch (err) {
    next(err);
  }
}

/**
 * 订单详情（B 端）
 */
async function getDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, {
        code: ErrorCode.ORDER_ID_INVALID,
        msg: "无效的订单 id",
      });
    }

    const order = await orderModel.findById(id);
    if (!order) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    const items = await orderModel.findItemsByOrderId(id);
    success(res, { ...order, items });
  } catch (err) {
    next(err);
  }
}

/**
 * 更新订单状态（发货等，遵循状态机）
 */
async function updateStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const status = Number(req.body.status);

    if (!id) {
      return fail(res, {
        code: ErrorCode.ORDER_ID_INVALID,
        msg: "无效的订单 id",
      });
    }

    const validStatuses = Object.values(OrderStatus);
    if (!validStatuses.includes(status)) {
      return fail(res, {
        code: ErrorCode.ORDER_STATUS_INVALID,
        msg: "无效的订单状态",
      });
    }

    const updated = await orderModel.updateStatus(id, status);
    if (!updated) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    success(res, updated);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getList,
  getDetail,
  updateStatus,
};
