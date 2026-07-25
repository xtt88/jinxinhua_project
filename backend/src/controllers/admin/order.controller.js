const { ErrorCode } = require("../../constants/errorCode");
const {
  ORDER_STATUS_VALUES,
  OrderStatus,
} = require("../../constants/orderStatus");
const { success, fail } = require("../../utils/response");
const orderModel = require("../../models/order.model");
const orderService = require("../../services/order.service");
const logisticsService = require("../../services/logistics.service");
const {
  notifyOrderStatusChange,
  OrderNotifyEvent,
} = require("../../services/orderNotify.service");

/**
 * 订单列表（B 端，仅主表分页）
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
 * 订单详情（B 端：主表 + items；已发货才挂物流）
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
      forClient: false,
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
 * B 端通用状态流转（仅 ALLOWED_TRANSITIONS，不含发货/确认配送）
 * PATCH /api/orders/:id/status
 * Body: { status: "refunding" | "refunded" | ... }
 */
async function updateOrderStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, {
        code: ErrorCode.ORDER_ID_INVALID,
        msg: "无效的订单 id",
      });
    }

    const toStatus = String(req.body?.status || "").trim();
    if (!ORDER_STATUS_VALUES.includes(toStatus)) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "无效的订单状态",
      });
    }

    // 发货 / 确认配送必须走专用接口
    if (
      toStatus === OrderStatus.PENDING_RECEIVE ||
      toStatus === OrderStatus.COMPLETED
    ) {
      return fail(res, {
        code: ErrorCode.ORDER_STATUS_TRANSITION,
        msg: "发货或确认配送请使用专用接口",
      });
    }

    const updated = await orderModel.updateStatus(id, toStatus);
    if (!updated) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    await logisticsService.tryUnsubscribeOnTerminalStatus(updated);
    const full = await orderModel.findById(id);
    success(res, full || updated);
  } catch (err) {
    next(err);
  }
}

/**
 * B 端发货：更新 orders + 写入 order_logistics_tracks + 可选订阅
 * POST /api/orders/:id/ship
 * Body 必填 express_way（0=快递发货，1=自行配送），由管理员发货时指定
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

    const updated = await orderService.shipOrder(id, req.body);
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

/**
 * B 端填写 / 修改自行配送排期时间
 * PATCH /api/orders/:id/ship-time
 * Body: { ship_time: "YYYY-MM-DD" }
 */
async function updateShipTime(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, {
        code: ErrorCode.ORDER_ID_INVALID,
        msg: "无效的订单 id",
      });
    }

    const updated = await orderModel.updateShipTime(id, req.body);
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

/**
 * B 端撤销自行配送发货
 * POST /api/orders/:id/unship
 */
async function unshipOrder(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!id) {
      return fail(res, {
        code: ErrorCode.ORDER_ID_INVALID,
        msg: "无效的订单 id",
      });
    }

    const updated = await orderModel.unshipOrder(id);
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

/**
 * B 端确认自行配送完成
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
    await logisticsService.tryUnsubscribeOnTerminalStatus(updated);
    success(res, updated);
  } catch (err) {
    next(err);
  }
}

/**
 * B 端查询订单物流（未发货返回占位）
 * GET /api/orders/:id/logistics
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
    if (!order) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    if (!orderService.shouldLoadLogistics(order.status)) {
      return success(res, orderService.emptyLogisticsForPendingShip());
    }

    const data = await logisticsService.getLogisticsForOrder(order);
    success(res, data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getList,
  getDetail,
  updateOrderStatus,
  shipOrder,
  updateShipTime,
  unshipOrder,
  confirmDelivery,
  getLogistics,
};
