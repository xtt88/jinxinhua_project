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
 * 管理员手机号密码登录
 */
async function login(req, res, next) {
  try {
    const { phone, password } = req.body;
    if (!phone || !password) {
      return fail(res, {
        code: ErrorCode.PARAM_INVALID,
        msg: "手机号和密码不能为空",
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

    const admin = await adminModel.verifyCredentials(phone, password);
    if (!admin) {
      return fail(res, {
        code: ErrorCode.ADMIN_CREDENTIALS_INVALID,
        msg: "手机号或密码错误",
        httpStatus: 401,
      });
    }

    if (admin.id > 0) {
      await adminModel.updateLastLoginAt(admin.id);
    }

    const expiresIn = getJwtExpiresIn();
    const token = jwt.sign(
      {
        id: admin.id,
        name: admin.name,
        phone: admin.phone,
        role: admin.role,
      },
      secret,
      { expiresIn }
    );

    success(res, {
      token,
      expiresIn,
      phone: admin.phone,
      name: admin.name,
      role: admin.role,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * 当前管理员信息（优先查 staffs，env 账号回退 JWT）
 */
async function getMe(req, res, next) {
  try {
    const userId = Number(req.user?.id) || 0;
    if (userId > 0) {
      const staff = await adminModel.findById(userId);
      if (staff) {
        const role = adminModel.STAFF_ROLES.includes(staff.role)
          ? staff.role
          : "staff";
        return success(res, {
          id: staff.id,
          name: staff.name ?? null,
          phone: staff.phone,
          role,
        });
      }
    }

    success(res, {
      id: userId,
      name: req.user?.name ?? null,
      phone: req.user?.phone,
      role: req.user?.role,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  getMe,
};
