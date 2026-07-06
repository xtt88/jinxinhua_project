const { ErrorCode } = require("../../constants/errorCode");
const { success, fail } = require("../../utils/response");
const orderModel = require("../../models/order.model");
const {
  notifyOrderStatusChange,
  OrderNotifyEvent,
} = require("../../services/orderNotify.service");

/**
 * 订单列表（B 端，返回完整字段含 customer_name）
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
 * 订单详情（B 端，返回完整字段含 customer_name）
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
 * B 端发货 / 排期配送
 * POST body 按 order.express_way 分支，校验与错误码由 orderModel.shipOrder 负责：
 * - 44006 非 pending_ship
 * - 44007 参数缺失 / 互斥字段 / 格式错误
 * - 44008 指定快递公司缺 customer_name
 */
async function shipOrder(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, {
        code: ErrorCode.ORDER_ID_INVALID,
        msg: "无效的订单 id",
      });
    }

    const updated = await orderModel.shipOrder(id, req.body);
    if (!updated) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    await notifyOrderStatusChange(id, OrderNotifyEvent.SHIPPED);
    success(res, updated);
  } catch (err) {
    next(err);
  }
}

/**
 * B 端确认自行配送完成
 * 校验与错误码由 orderModel.confirmDelivery 负责：
 * - 44009 非自行配送
 * - 44010 未排期（ship_time 为空）
 * - 44011 非 pending_receive
 */
async function confirmDelivery(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, {
        code: ErrorCode.ORDER_ID_INVALID,
        msg: "无效的订单 id",
      });
    }

    const updated = await orderModel.confirmDelivery(id);
    if (!updated) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    await notifyOrderStatusChange(id, OrderNotifyEvent.DELIVERED);
    success(res, updated);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getList,
  getDetail,
  shipOrder,
  confirmDelivery,
};
