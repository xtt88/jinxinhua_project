const { Router } = require("express");
const authController = require("../controllers/auth.controller");
const { authMiddleware } = require("../middleware/auth.middleware");

const router = Router();

router.post("/wx-login", (req, res, next) => {
    console.log("Route matched!"); // 添加这行
    authController.wxLogin(req, res, next);
  });
router.get("/me", authMiddleware, authController.getMe);

module.exports = router;
