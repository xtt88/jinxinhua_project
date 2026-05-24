const jwt = require("jsonwebtoken");
const authModel = require("../models/auth.model");
const userModel = require("../models/user.model");

function getJwtSecret() {
  return process.env.JWT_SECRET;
}

function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || "7d";
}

async function wxLogin(req, res, next) {
  try {
    const { code } = req.body;
    if (!code || typeof code !== "string") {
      return res.status(400).json({ message: "缺少 code 或格式错误" });
    }

    const secret = getJwtSecret();
    if (!secret) {
      return res.status(500).json({ message: "服务器未配置 JWT_SECRET" });
    }

    const session = await authModel.exchangeJsCode(code.trim());
    const user = await userModel.findOrCreateByOpenid(session.openid);

    const payload = {
      id: user.id,
      openid: user.openid,
    };

    const expiresIn = getJwtExpiresIn();
    const token = jwt.sign(payload, secret, { expiresIn });
    console.log('payload', payload)

    res.json({
      token,
      expiresIn,
    });
  } catch (err) {
    next(err);
  }
}

function getMe(req, res) {
  res.json({
    id: req.user.id,
    openid: req.user.openid,
  });
}

module.exports = {
  wxLogin,
  getMe,
};
