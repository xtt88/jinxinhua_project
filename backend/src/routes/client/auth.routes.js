const { Router } = require("express");
const authController = require("../../controllers/client/auth.controller");
const { authMiddleware } = require("../../middleware/auth.middleware");

const router = Router();

router.post("/wx-login", authController.wxLogin);
router.get("/me", authMiddleware, authController.getMe);

module.exports = router;
