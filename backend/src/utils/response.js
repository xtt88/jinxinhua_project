const { ErrorCode, ErrorMessages } = require("../constants/errorCode");

/**
 * 成功响应：{ code: 0, msg, data }
 * @param {import('express').Response} res
 * @param {*} data
 * @param {string} [msg]
 */
function success(res, data, msg = "success") {
  res.json({ code: ErrorCode.OK, msg, data });
}

/**
 * 失败响应：{ code, msg, data: null }
 * @param {import('express').Response} res
 * @param {object} options
 * @param {number} options.code
 * @param {string} [options.msg]
 * @param {number} [options.httpStatus]
 */
function fail(res, { code, msg, httpStatus = 400, data = null }) {
  const message = msg || ErrorMessages[code] || "请求失败";
  res.status(httpStatus).json({ code, msg: message, data });
}

module.exports = {
  success,
  fail,
};
