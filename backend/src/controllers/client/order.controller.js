const { ErrorCode } = require("../../constants/errorCode");
const { OrderStatus } = require("../../constants/orderStatus");
const { normalizeExpressWay } = require("../../constants/expressWay");
const { success, fail } = require("../../utils/response");
const orderModel = require("../../models/order.model");
const productModel = require("../../models/product.model");
const paymentService = require("../../services/payment.service");
const logisticsService = require("../../services/logistics.service");
const { preDeductStock, releaseStock } = require("../../config/redis");

/** C 端不展示的订单内部字段（寄件人手机尾号，仅 B 端履约使用） */
const CLIENT_HIDDEN_ORDER_FIELDS = ["customer_name"];

/**
 * 裁剪 C 端订单响应：保留 express_way / shipper_code / tracking_no / ship_time 等买家可见字段
 * @param {object|null} order
 * @returns {object|null}
 */
function sanitizeOrderForClient(order) {
  if (!order) {
    return order;
  }
  const sanitized = { ...order };
  for (const field of CLIENT_HIDDEN_ORDER_FIELDS) {
    delete sanitized[field];
  }
  return sanitized;
}

/**
 * 我的订单列表
 */
async function getList(req, res, next) {
  try {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 20;
    const data = await orderModel.findByUserId(req.user.id, { page, pageSize });
    success(res, {
      ...data,
      list: data.list.map(sanitizeOrderForClient),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 订单详情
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
    if (!order || order.user_id !== req.user.id) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
    }

    const items = await orderModel.findItemsByOrderId(id);
    success(res, sanitizeOrderForClient({ ...order, items }));
  } catch (err) {
    next(err);
  }
}

/**
 * 校验 items 中所有商品 express_way 是否一致
 * @returns {{ ok: true, expressWay: number } | { ok: false, groups: Record<string, number[]> }}
 */
function validateItemsExpressWay(productEntries) {
  const groups = {};

  for (const { product_id, express_way } of productEntries) {
    const way = normalizeExpressWay(express_way);
    if (!groups[way]) {
      groups[way] = [];
    }
    groups[way].push(product_id);
  }

  const wayKeys = Object.keys(groups);
  if (wayKeys.length <= 1) {
    return { ok: true, expressWay: Number(wayKeys[0]) };
  }

  return { ok: false, groups };
}

/**
 * 创建订单（按 items 数组下单）
 */
async function createOrder(req, res, next) {
  try {
    const { address_id, address_snap, items, remark } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "items 必须为非空数组",
      });
    }

    const normalizedItems = [];
    const expressWayEntries = [];

    for (const item of items) {
      const productId = Number(item.product_id);
      const quantity = Number(item.quantity);
      if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
        return fail(res, {
          code: ErrorCode.PARAM_INVALID,
          msg: "items 中 product_id / quantity 无效",
        });
      }

      const product = await productModel.findById(productId);
      if (!product || product.status !== 1) {
        return fail(res, {
          code: ErrorCode.PRODUCT_NOT_FOUND,
          msg: `商品 ${productId} 不存在或未上架`,
          httpStatus: 404,
        });
      }

      expressWayEntries.push({
        product_id: productId,
        express_way: product.express_way,
      });

      const unitPrice = product.min_price;
      const deducted = await preDeductStock(item.sku_id || 0, quantity);
      if (item.sku_id && !deducted) {
        return fail(res, {
          code: ErrorCode.ORDER_STOCK_INSUFFICIENT,
          msg: "库存不足",
        });
      }

      normalizedItems.push({
        product_id: productId,
        product_snap: {
          id: product.id,
          brand_name: product.brand_name,
          product_name: product.product_name,
          min_price: product.min_price,
          main_images: product.main_images,
        },
        quantity,
        unit_price: unitPrice,
        subtotal: unitPrice * quantity,
        sku_id: item.sku_id,
      });
    }

    const expressWayCheck = validateItemsExpressWay(expressWayEntries);
    if (!expressWayCheck.ok) {
      return fail(res, {
        code: ErrorCode.ORDER_EXPRESS_WAY_MISMATCH,
        msg: "购物车内商品配送方式不同，请分开结算",
        data: { groups: expressWayCheck.groups },
      });
    }

    try {
      const order = await orderModel.createOrder({
        user_id: req.user.id,
        address_id: address_id ?? null,
        address_snap: address_snap ?? null,
        items: normalizedItems,
        remark,
        express_way: expressWayCheck.expressWay,
      });
      success(res, sanitizeOrderForClient(order));
    } catch (err) {
      for (const item of normalizedItems) {
        if (item.sku_id) {
          await releaseStock(item.sku_id, item.quantity);
        }
      }
      throw err;
    }
  } catch (err) {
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
    success(res, sanitizeOrderForClient(updated));
  } catch (err) {
    next(err);
  }
}

/**
 * 微信支付回调（公开接口，需验签）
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
 * C 端查询订单物流（JWT，仅本人订单）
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
    if (!order || order.user_id !== req.user.id) {
      return fail(res, {
        code: ErrorCode.ORDER_NOT_FOUND,
        msg: "订单不存在",
        httpStatus: 404,
      });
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
  createOrder,
  cancelOrder,
  payNotify,
  getLogistics,
};
