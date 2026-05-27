const { ErrorCode } = require("../constants/errorCode");

/**
 * Express 全局错误处理中间件
 */
function errorHandler(err, req, res, _next) {
  const status = Number(err.status) || 500;
  const code = err.code || ErrorCode.INTERNAL_ERROR;
  const msg = err.message || "Internal Server Error";

  if (status >= 500) {
    console.error("[error]", err);
  }

  const body = { code, msg, data: null };
  if (err.errcode !== undefined) {
    body.errcode = err.errcode;
  }

  res.status(status).json(body);
}

module.exports = {
  errorHandler,
};
