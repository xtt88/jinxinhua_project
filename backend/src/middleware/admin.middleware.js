const { ErrorCode } = require("../constants/errorCode");
const { fail } = require("../utils/response");
const { STAFF_ROLES } = require("../models/admin.model");

/**
 * B 端员工角色校验（需在 authMiddleware 之后使用）
 */
function adminMiddleware(req, res, next) {
  if (!req.user) {
    return fail(res, {
      code: ErrorCode.UNAUTHORIZED,
      msg: "未提供凭证",
      httpStatus: 401,
    });
  }

  if (!STAFF_ROLES.includes(req.user.role)) {
    return fail(res, {
      code: ErrorCode.FORBIDDEN,
      msg: "需要后台员工权限",
      httpStatus: 403,
    });
  }

  next();
}

module.exports = {
  adminMiddleware,
};
