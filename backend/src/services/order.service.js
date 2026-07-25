/**
 * 订单领域 Service：下单 / 详情 / 发货编排
 * 状态说明：本库「已发货」对应 enum `pending_receive`（非文档里的 shipped 字面量）
 */

const { ErrorCode } = require("../constants/errorCode");
const { OrderStatus } = require("../constants/orderStatus");
const { ExpressWay, normalizeExpressWay } = require("../constants/expressWay");
const orderModel = require("../models/order.model");
const productModel = require("../models/product.model");
const skuModel = require("../models/sku.model");
const addressModel = require("../models/address.model");
const logisticsService = require("./logistics.service");
const {
  notifyOrderStatusChange,
  OrderNotifyEvent,
} = require("./orderNotify.service");

/** 已发货及之后：才关联查询 order_logistics_tracks */
const LOGISTICS_VISIBLE_STATUSES = new Set([
  OrderStatus.PENDING_RECEIVE,
  OrderStatus.COMPLETED,
]);

const CLIENT_HIDDEN_ORDER_FIELDS = ["customer_name", "shipper_code"];

function createBizError(message, code, httpStatus = 400, data) {
  const err = new Error(message);
  err.status = httpStatus;
  err.code = code;
  if (data !== undefined) {
    err.data = data;
  }
  return err;
}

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

/** 待发货等未发货状态的物流占位（B 端完整结构） */
function emptyLogisticsForPendingShip() {
  return {
    state: null,
    state_label: null,
    tracks: [],
    last_update_time: null,
    delayed: false,
    delay_hint: null,
    no_tracking: true,
    hint: "商家尚未发货",
  };
}

/** C 端未发货占位：仅 tracks，符合物流表字段红线 */
function emptyTracksForPendingShip() {
  return logisticsService.emptyTracksForClient({
    noTracking: true,
    hint: "商家尚未发货",
  });
}

function shouldLoadLogistics(status) {
  return LOGISTICS_VISIBLE_STATUSES.has(status);
}

/**
 * 校验 items 中所有商品 express_way 是否一致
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
 * 将地址行转为 address_snap JSON 内容
 */
function toAddressSnap(address) {
  if (!address) {
    return null;
  }
  return {
    id: address.id,
    name: address.name,
    phone: address.phone,
    province: address.province,
    city: address.city,
    district: address.district,
    detail: address.detail,
  };
}

/**
 * 解析/补全地址快照：优先 body.address_snap，否则按 address_id 查库序列化
 */
async function resolveAddressSnap(userId, addressId, addressSnap) {
  if (addressSnap && typeof addressSnap === "object") {
    return {
      address_id: addressId ?? addressSnap.id ?? null,
      address_snap: addressSnap,
    };
  }

  if (addressId) {
    const address = await addressModel.findByIdAndUserId(addressId, userId);
    if (!address) {
      throw createBizError(
        "收货地址不存在",
        ErrorCode.ADDRESS_NOT_FOUND,
        404
      );
    }
    return {
      address_id: address.id,
      address_snap: toAddressSnap(address),
    };
  }

  throw createBizError(
    "下单必须提供 address_snap 或有效的 address_id",
    ErrorCode.PARAM_INVALID
  );
}

/**
 * 解析行项目：商品校验、SKU 价格、库存预检（仅检查，不预扣）
 */
async function buildOrderLineItems(rawItems) {
  const normalizedItems = [];
  const expressWayEntries = [];

  for (const item of rawItems) {
    const productId = Number(item.product_id);
    const quantity = Number(item.quantity);
    if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
      throw createBizError(
        "items 中 product_id / quantity 无效",
        ErrorCode.PARAM_INVALID
      );
    }

    const product = await productModel.findById(productId);
    if (!product || product.status !== 1) {
      throw createBizError(
        `商品 ${productId} 不存在或未上架`,
        ErrorCode.PRODUCT_NOT_FOUND,
        404
      );
    }

    expressWayEntries.push({
      product_id: productId,
      express_way: product.express_way,
    });

    let sku = null;
    const skuId = item.sku_id != null ? Number(item.sku_id) : 0;
    if (skuId) {
      sku = await skuModel.findById(skuId);
      if (!sku || sku.product_id !== productId || Number(sku.status) !== 1) {
        throw createBizError(
          `SKU ${skuId} 无效`,
          ErrorCode.SKU_NOT_FOUND,
          404
        );
      }
    } else {
      const activeSkus = await skuModel.findActiveByProductId(productId);
      if (activeSkus.length === 1) {
        sku = activeSkus[0];
      } else if (activeSkus.length > 1) {
        throw createBizError(
          `商品 ${productId} 存在多规格，请传入 sku_id`,
          ErrorCode.PARAM_INVALID
        );
      }
    }

    // 售价取 SKU/商品真实单价；无独立折扣字段，不引入硬编码优惠
    const unitPrice = orderModel.toCents(
      sku != null ? sku.price : product.min_price
    );

    if (sku && Number(sku.stock) < quantity) {
      throw createBizError("库存不足", ErrorCode.ORDER_STOCK_INSUFFICIENT);
    }

    const images =
      sku && Array.isArray(sku.images) && sku.images.length > 0
        ? sku.images
        : product.main_images;

    normalizedItems.push({
      product_id: productId,
      sku_id: sku ? sku.id : null,
      product_snap: {
        id: product.id,
        brand_name: product.brand_name,
        product_name: product.product_name,
        name: product.product_name,
        min_price: unitPrice,
        unit_price: unitPrice,
        main_images: images,
        images,
        sales_count: product.sales_count ?? 0,
        ...(sku && sku.attributes ? { attributes: sku.attributes } : {}),
        ...(sku ? { sku_id: sku.id } : {}),
      },
      quantity,
      unit_price: unitPrice,
      subtotal: unitPrice * quantity,
    });
  }

  return { normalizedItems, expressWayEntries };
}

/**
 * 第一阶段：用户下单结算
 * POST /api/orders
 * 仅校验库存并落单，不扣减真实库存
 */
async function createOrder(userId, body) {
  const { address_id, address_snap, items, remark } = body || {};

  if (!Array.isArray(items) || items.length === 0) {
    throw createBizError("items 必须为非空数组", ErrorCode.PARAM_INVALID);
  }

  const built = await buildOrderLineItems(items);

  const expressWayCheck = validateItemsExpressWay(built.expressWayEntries);
  if (!expressWayCheck.ok) {
    throw createBizError(
      "购物车内商品配送方式不同，请分开结算",
      ErrorCode.ORDER_EXPRESS_WAY_MISMATCH,
      400,
      { groups: expressWayCheck.groups }
    );
  }

  const address = await resolveAddressSnap(userId, address_id, address_snap);

  const order = await orderModel.createOrder({
    user_id: userId,
    address_id: address.address_id,
    address_snap: address.address_snap,
    items: built.normalizedItems,
    remark,
    express_way: expressWayCheck.expressWay,
  });

  return sanitizeOrderForClient(order);
}

/**
 * 订单详情（按状态按需加载物流）
 * GET /api/orders/:id
 * - C 端（forClient=true）：仅挂载 tracks（只读 tracks_json）
 * - B 端：挂载完整物流（可含 state / 缓存刷新）
 */
async function getOrderDetail(orderId, { userId = null, forClient = true } = {}) {
  const detail = await orderModel.findDetailById(orderId, { forClient });
  if (!detail) {
    return null;
  }
  if (userId != null && detail.user_id !== userId) {
    return null;
  }

  let logistics;
  if (shouldLoadLogistics(detail.status)) {
    if (forClient) {
      logistics = await logisticsService.getTracksForClient(detail);
    } else {
      // 刷新快递鸟需要 orders.shipper_code
      const orderForLogistics = (await orderModel.findById(orderId)) || detail;
      logistics = await logisticsService.getLogisticsForOrder(orderForLogistics);
    }
  } else {
    logistics = forClient
      ? emptyTracksForPendingShip()
      : emptyLogisticsForPendingShip();
  }

  const payload = { ...detail, logistics };
  return forClient ? sanitizeOrderForClient(payload) : payload;
}

/**
 * 第三阶段：后台发货
 * POST /api/orders/:id/ship
 * - body.express_way 必填（0=快递，1=自行配送），由管理员发货时指定
 * - 更新 orders.status → pending_receive，写入 express_way 及对应履约字段
 * - 快递：事务内镜像写入 order_logistics_tracks
 * - 可选：快递鸟订阅（失败不回滚发货）
 */
async function shipOrder(orderId, body) {
  const updated = await orderModel.shipOrder(orderId, body || {});
  if (!updated) {
    return null;
  }

  await notifyOrderStatusChange(orderId, OrderNotifyEvent.SHIPPED);

  if (updated.express_way === ExpressWay.COURIER) {
    try {
      await logisticsService.subscribeAfterShip(updated, {
        shipper_code: updated.shipper_code || body.shipper_code,
        customer_name: updated.customer_name || body.customer_name,
      });
    } catch (err) {
      console.error(
        "[order.service] subscribeAfterShip failed",
        updated.order_no,
        err.message
      );
    }
  }

  return updated;
}

module.exports = {
  createOrder,
  getOrderDetail,
  shipOrder,
  sanitizeOrderForClient,
  shouldLoadLogistics,
  emptyLogisticsForPendingShip,
  emptyTracksForPendingShip,
  LOGISTICS_VISIBLE_STATUSES,
};
