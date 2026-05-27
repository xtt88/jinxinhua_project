const { ErrorCode } = require("../constants/errorCode");
const { fail } = require("../utils/response");

/**
 * B 端管理员角色校验（需在 authMiddleware 之后使用）
 */
function adminMiddleware(req, res, next) {
  if (!req.user) {
    return fail(res, {
      code: ErrorCode.UNAUTHORIZED,
      msg: "未提供凭证",
      httpStatus: 401,
    });
  }

  if (req.user.role !== "admin") {
    return fail(res, {
      code: ErrorCode.FORBIDDEN,
      msg: "需要管理员权限",
      httpStatus: 403,
    });
  }

  next();
}

module.exports = {
  adminMiddleware,
};
