const jwt = require("jsonwebtoken");
const { ErrorCode } = require("../constants/errorCode");
const { fail } = require("../utils/response");

/**
 * JWT Bearer 鉴权中间件，解析后写入 req.user
 */
function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string" || !header.startsWith("Bearer ")) {
    return fail(res, {
      code: ErrorCode.UNAUTHORIZED,
      msg: "未提供凭证",
      httpStatus: 401,
    });
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    return fail(res, {
      code: ErrorCode.UNAUTHORIZED,
      msg: "未提供凭证",
      httpStatus: 401,
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return fail(res, {
      code: ErrorCode.INTERNAL_ERROR,
      msg: "服务器未配置 JWT_SECRET",
      httpStatus: 500,
    });
  }

  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return fail(res, {
        code: ErrorCode.UNAUTHORIZED,
        msg: "token 已过期",
        httpStatus: 401,
      });
    }
    return fail(res, {
      code: ErrorCode.UNAUTHORIZED,
      msg: "token 无效",
      httpStatus: 401,
    });
  }
}

module.exports = {
  authMiddleware,
};
