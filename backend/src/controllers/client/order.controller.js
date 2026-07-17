const { ErrorCode } = require("../../constants/errorCode");
const { OrderStatus } = require("../../constants/orderStatus");
const { success, fail } = require("../../utils/response");
const orderModel = require("../../models/order.model");
const orderService = require("../../services/order.service");
const paymentService = require("../../services/payment.service");
const logisticsService = require("../../services/logistics.service");

/**
 * 我的订单列表（主表分页；明细为二次批量挂载，非 JOIN）
 * GET /api/orders?page=&pageSize=&status=&keyword=
 */
async function getList(req, res, next) {
  try {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 20;
    const status = req.query.status;
    const keyword = req.query.keyword;
    const data = await orderModel.findByUserId(req.user.id, {
      page,
      pageSize,
      status,
      keyword,
      includeItems: true,
    });
    success(res, {
      ...data,
      list: data.list.map(orderService.sanitizeOrderForClient),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 订单详情：orders + order_items；仅已发货(pending_receive)/已完成才查物流
 * C 端仅挂载 tracks（只读 tracks_json）
 * GET /api/orders/:id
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

    const detail = await orderService.getOrderDetail(id, {
      userId: req.user.id,
      forClient: true,
    });
    if (!detail) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    success(res, detail);
  } catch (err) {
    next(err);
  }
}

/**
 * 创建订单（落单 + 清购物车；库存于支付成功后扣减）
 */
async function createOrder(req, res, next) {
  try {
    const order = await orderService.createOrder(req.user.id, req.body);
    success(res, order);
  } catch (err) {
    if (err.code) {
      return fail(res, {
        code: err.code,
        msg: err.message,
        data: err.data,
        httpStatus: err.status || 400,
      });
    }
    next(err);
  }
}

/**
 * 取消待付款订单
 */
async function cancelOrder(req, res, next) {
  try {
    const id = Number(req.params.id);
    const order = await orderModel.findById(id);
    if (!order || order.user_id !== req.user.id) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    if (order.status !== OrderStatus.PENDING_PAY) {
      return fail(res, {
        code: ErrorCode.ORDER_STATUS_INVALID,
        msg: "仅待付款订单可取消",
      });
    }

    const updated = await orderModel.updateStatus(id, OrderStatus.CANCELLED);
    await logisticsService.tryUnsubscribeOnTerminalStatus(updated);
    success(res, orderService.sanitizeOrderForClient(updated));
  } catch (err) {
    next(err);
  }
}

/**
 * 微信支付回调（公开接口）
 */
async function payNotify(req, res, next) {
  try {
    const result = await paymentService.handlePayNotify(req.body);
    res.json({ code: "SUCCESS", message: "成功" });
    return result;
  } catch (err) {
    next(err);
  }
}

/**
 * C 端查询订单物流（JWT，仅本人；未发货返回空占位）
 * GET /api/orders/:id/logistics
 * 红线：仅读 tracks_json，不依赖/不返回轨迹表其他字段
 */
async function getLogistics(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, {
        code: ErrorCode.ORDER_ID_INVALID,
        msg: "无效的订单 id",
      });
    }

    const order = await orderModel.findById(id);
    if (!order || order.user_id !== req.user.id) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    if (!orderService.shouldLoadLogistics(order.status)) {
      return success(res, orderService.emptyTracksForPendingShip());
    }

    const data = await logisticsService.getTracksForClient(order);
    success(res, data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getList,
  getDetail,
  createOrder,
  cancelOrder,
  payNotify,
  getLogistics,
};
