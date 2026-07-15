const { ErrorCode } = require("../../constants/errorCode");
const { success, fail } = require("../../utils/response");
const addressModel = require("../../models/address.model");

const PHONE_REG = /^\d{11}$/;

/**
 * 从 JWT 鉴权中间件写入的 req.user 中获取当前登录用户 ID。
 * user_id 仅来源于 Token，不接受前端传参。
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {number|null} 无效时返回 null（并已响应 401）
 */
function getCurrentUserId(req, res) {
  const rawId = req.user?.id;
  if (rawId == null || rawId === "") {
    fail(res, {
      code: ErrorCode.UNAUTHORIZED,
      msg: "未登录或凭证无效",
      httpStatus: 401,
    });
    return null;
  }

  const userId = Number(rawId);
  if (!Number.isInteger(userId) || userId <= 0) {
    fail(res, {
      code: ErrorCode.UNAUTHORIZED,
      msg: "用户身份无效",
      httpStatus: 401,
    });
    return null;
  }

  return userId;
}

/**
 * 解析布尔入参（兼容 true/1/"1"/"true"）
 * @param {*} value
 */
function parseIsDefault(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

const REQUIRED_FIELDS = [
  { key: "name", label: "收货人姓名" },
  { key: "phone", label: "手机号" },
  { key: "province", label: "省份" },
  { key: "city", label: "城市" },
  { key: "district", label: "区/县" },
  { key: "detail", label: "详细地址" },
];

/**
 * 手机号脱敏：138****1234
 * @param {string} phone
 */
function maskPhone(phone) {
  if (!phone || phone.length < 7) {
    return phone;
  }
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

/**
 * 列表项对外字段（不含 user_id、时间戳）
 * @param {object} row
 * @param {{ maskPhone?: boolean }} [options]
 */
function toPublicAddress(row, { maskPhone: shouldMask = false } = {}) {
  return {
    id: row.id,
    name: row.name,
    phone: shouldMask ? maskPhone(row.phone) : row.phone,
    province: row.province,
    city: row.city,
    district: row.district,
    detail: row.detail,
    is_default: row.is_default,
  };
}

/**
 * 获取当前用户收货地址列表
 */
async function getList(req, res, next) {
  try {
    const userId = getCurrentUserId(req, res);
    if (userId == null) {
      return;
    }

    const list = await addressModel.findByUserId(userId);
    success(
      res,
      list.map((row) => toPublicAddress(row, { maskPhone: true }))
    );
  } catch (err) {
    next(err);
  }
}

/**
 * 新增收货地址
 * Body 仅接受：name, phone, province, city, district, detail, is_default
 */
async function create(req, res, next) {
  try {
    const userId = getCurrentUserId(req, res);
    if (userId == null) {
      return;
    }

    const cleaned = parseAddressBody(req.body || {});
    if (cleaned.error) {
      return fail(res, cleaned.error);
    }

    // 忽略前端可能传入的 user_id，归属权仅由鉴权上下文决定
    const existingCount = await addressModel.countByUserId(userId);

    // 首条地址强制设为默认
    let isDefault = cleaned.is_default;
    if (existingCount === 0) {
      isDefault = true;
    }

    const created = await addressModel.createAddress({
      user_id: userId,
      name: cleaned.name,
      phone: cleaned.phone,
      province: cleaned.province,
      city: cleaned.city,
      district: cleaned.district,
      detail: cleaned.detail,
      is_default: isDefault,
    });

    success(res, toPublicAddress(created));
  } catch (err) {
    next(err);
  }
}

/**
 * 更新收货地址
 * Body 仅接受：name, phone, province, city, district, detail, is_default
 */
async function update(req, res, next) {
  try {
    const userId = getCurrentUserId(req, res);
    if (userId == null) {
      return;
    }

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "无效的地址 id",
      });
    }

    const cleaned = parseAddressBody(req.body || {});
    if (cleaned.error) {
      return fail(res, cleaned.error);
    }

    const updated = await addressModel.updateAddress(id, userId, {
      name: cleaned.name,
      phone: cleaned.phone,
      province: cleaned.province,
      city: cleaned.city,
      district: cleaned.district,
      detail: cleaned.detail,
      is_default: cleaned.is_default,
    });

    if (!updated) {
      return fail(res, {
        code: ErrorCode.ADDRESS_NOT_FOUND,
        msg: "地址不存在",
        httpStatus: 404,
      });
    }

    success(res, toPublicAddress(updated));
  } catch (err) {
    next(err);
  }
}

/**
 * 校验并清洗地址 Body
 * @param {object} body
 * @returns {{ error: object } | { name: string, phone: string, province: string, city: string, district: string, detail: string, is_default: boolean }}
 */
function parseAddressBody(body) {
  const cleaned = {};

  for (const { key, label } of REQUIRED_FIELDS) {
    const raw = body[key];
    if (raw == null || String(raw).trim() === "") {
      return {
        error: {
          code: ErrorCode.PARAM_INVALID,
          msg: `${label}不能为空`,
        },
      };
    }
    cleaned[key] = String(raw).trim();
  }

  if (!PHONE_REG.test(cleaned.phone)) {
    return {
      error: {
        code: ErrorCode.ADDRESS_PHONE_INVALID,
        msg: "手机号格式不正确，需为11位数字",
      },
    };
  }

  cleaned.is_default = parseIsDefault(body.is_default);
  return cleaned;
}

/**
 * 将指定地址设为当前用户的默认地址
 * 保证同一用户下仅有一条 is_default = 1
 */
async function setDefault(req, res, next) {
  try {
    const userId = getCurrentUserId(req, res);
    if (userId == null) {
      return;
    }

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "无效的地址 id",
      });
    }

    const updated = await addressModel.setDefaultAddress(id, userId);
    if (!updated) {
      return fail(res, {
        code: ErrorCode.ADDRESS_NOT_FOUND,
        msg: "地址不存在",
        httpStatus: 404,
      });
    }

    success(res, toPublicAddress(updated));
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getList,
  create,
  update,
  setDefault,
};
