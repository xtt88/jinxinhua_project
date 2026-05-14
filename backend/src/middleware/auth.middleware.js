const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string" || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "未提供凭证" });
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    return res.status(401).json({ message: "未提供凭证" });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.log('middleware secret', secret)
    return res.status(500).json({ message: "服务器未配置 JWT_SECRET" });
  }

  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ message: "token 已过期" });
    }
    return res.status(401).json({ message: "token 无效" });
  }
}

module.exports = {
  authMiddleware,
};
