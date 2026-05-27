const jwt = require("jsonwebtoken");
const { ErrorCode } = require("../../constants/errorCode");
const { success, fail } = require("../../utils/response");
const wechatService = require("../../services/wechat.service");
const userModel = require("../../models/user.model");

function getJwtSecret() {
  return process.env.JWT_SECRET;
}

function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || "7d";
}

/**
 * 微信小程序 code 换 JWT
 */
async function wxLogin(req, res, next) {
  try {
    const { code } = req.body;
    if (!code || typeof code !== "string") {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "缺少 code 或格式错误",
      });
    }

    const secret = getJwtSecret();
    if (!secret) {
      return fail(res, {
        code: ErrorCode.INTERNAL_ERROR,
        msg: "服务器未配置 JWT_SECRET",
        httpStatus: 500,
      });
    }

    const session = await wechatService.exchangeJsCode(code.trim());
    const user = await userModel.findOrCreateByOpenid(session.openid);

    const payload = {
      id: user.id,
      openid: user.openid,
      role: "user",
    };

    const expiresIn = getJwtExpiresIn();
    const token = jwt.sign(payload, secret, { expiresIn });

    success(res, { token, expiresIn });
  } catch (err) {
    next(err);
  }
}

/**
 * 当前登录用户信息
 */
function getMe(req, res) {
  success(res, {
    id: req.user.id,
    openid: req.user.openid,
  });
}

module.exports = {
  wxLogin,
  getMe,
};
