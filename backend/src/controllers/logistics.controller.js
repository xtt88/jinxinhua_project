const logisticsService = require("../services/logistics.service");
const orderService = require("../services/order.service");
const { kdniaoConfig } = require("../config/kdniao");
const { ErrorCode } = require("../constants/errorCode");
const { success, fail } = require("../utils/response");
const orderModel = require("../models/order.model");
const { STAFF_ROLES } = require("../models/admin.model");

/**
 * 按订单号实时物流查询（读本地缓存，过期则调第三方更新）
 * GET /api/logistics/track?order_no=
 * 需 JWT；普通用户仅可查本人订单，员工可查任意订单。
 * - C 端：仅返回 tracks（只读 tracks_json）
 * - 员工：完整物流（可含 state / 缓存刷新）
 * 未发货（非 pending_receive / completed）不查轨迹表，返回占位。
 */
async function trackByOrderNo(req, res, next) {
  try {
    const orderNo = String(req.query.order_no || "").trim();
    if (!orderNo) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "order_no 为必填项",
      });
    }

    const isStaff = STAFF_ROLES.includes(req.user?.role);
    const order = await orderModel.findByOrderNo(orderNo);
    if (!order) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    if (!isStaff && order.user_id !== req.user?.id) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    if (!orderService.shouldLoadLogistics(order.status)) {
      const empty = isStaff
        ? orderService.emptyLogisticsForPendingShip()
        : orderService.emptyTracksForPendingShip();
      return success(res, {
        order_no: order.order_no,
        order_id: order.id,
        tracking_no: order.tracking_no,
        ...empty,
      });
    }

    const data = isStaff
      ? await logisticsService.getLogisticsForOrder(order)
      : await logisticsService.getTracksForClient(order);

    const payload = {
      order_no: order.order_no,
      order_id: order.id,
      tracking_no: order.tracking_no,
      ...data,
    };

    if (isStaff) {
      payload.shipper_code = order.shipper_code ?? null;
    }

    success(res, payload);
  } catch (err) {
    next(err);
  }
}

/**
 * 快递鸟在途监控回调（公开，需 DataSign 验签）
 * POST /api/logistics/kdn-callback
 */
async function kdnCallback(req, res, next) {
  try {
    const body = req.body || {};
    const result = await logisticsService.handleCallback(body);

    if (!result.success) {
      return res.status(400).json({
        EBusinessID: kdniaoConfig.eBusinessId || "",
        UpdateTime: new Date().toISOString(),
        Success: false,
        Reason: result.reason || "处理失败",
      });
    }

    res.json({
      EBusinessID: kdniaoConfig.eBusinessId || "",
      UpdateTime: new Date().toISOString(),
      Success: true,
      Reason: "",
    });
  } catch (err) {
    console.error("[logistics] kdnCallback error:", err.message);
    next(err);
  }
}

module.exports = {
  kdnCallback,
  trackByOrderNo,
};
