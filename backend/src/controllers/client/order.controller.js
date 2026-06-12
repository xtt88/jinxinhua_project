const { ErrorCode } = require("../../constants/errorCode");
const { OrderStatus } = require("../../constants/orderStatus");
const { success, fail } = require("../../utils/response");
const orderModel = require("../../models/order.model");
const productModel = require("../../models/product.model");
const paymentService = require("../../services/payment.service");
const { preDeductStock, releaseStock } = require("../../config/redis");

/**
 * 我的订单列表
 */
async function getList(req, res, next) {
  try {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 20;
    const data = await orderModel.findByUserId(req.user.id, { page, pageSize });
    success(res, data);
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
    success(res, { ...order, items });
  } catch (err) {
    next(err);
  }
}

/**
 * 创建订单（骨架：按 items 数组下单，后续可接购物车/地址）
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

    try {
      const order = await orderModel.createOrder({
        user_id: req.user.id,
        address_id: address_id ?? null,
        address_snap: address_snap ?? null,
        items: normalizedItems,
        remark,
      });
      success(res, order);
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

    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      return fail(res, {
        code: ErrorCode.ORDER_STATUS_INVALID,
        msg: "仅待付款订单可取消",
      });
    }

    const updated = await orderModel.updateStatus(id, OrderStatus.CANCELLED);
    success(res, updated);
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

module.exports = {
  getList,
  getDetail,
  createOrder,
  cancelOrder,
  payNotify,
};
