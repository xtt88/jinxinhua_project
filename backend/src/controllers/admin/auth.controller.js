const jwt = require("jsonwebtoken");
const { ErrorCode } = require("../../constants/errorCode");
const { success, fail } = require("../../utils/response");
const adminModel = require("../../models/admin.model");

function getJwtSecret() {
  return process.env.JWT_SECRET;
}

function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || "7d";
}

/**
 * 管理员账号密码登录
 */
async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "用户名和密码不能为空",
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

    const admin = await adminModel.verifyCredentials(username, password);
    if (!admin) {
      return fail(res, {
        code: ErrorCode.ADMIN_CREDENTIALS_INVALID,
        msg: "用户名或密码错误",
        httpStatus: 401,
      });
    }

    const expiresIn = getJwtExpiresIn();
    const token = jwt.sign(
      { id: admin.id, username: admin.username, role: "admin" },
      secret,
      { expiresIn }
    );

    success(res, { token, expiresIn, username: admin.username });
  } catch (err) {
    next(err);
  }
}

/**
 * 当前管理员信息
 */
function getMe(req, res) {
  success(res, {
    id: req.user.id,
    username: req.user.username,
    role: req.user.role,
  });
}

module.exports = {
  login,
  getMe,
};
