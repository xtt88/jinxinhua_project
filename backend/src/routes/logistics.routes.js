const { Router } = require("express");
const logisticsController = require("../controllers/logistics.controller");
const { authMiddleware } = require("../middleware/auth.middleware");

const router = Router();

/** 快递鸟在途监控推送回调（公开，无 JWT） */
router.post("/kdn-callback", logisticsController.kdnCallback);

/** 按订单号查物流（JWT；读缓存，过期刷新第三方） */
router.get("/track", authMiddleware, logisticsController.trackByOrderNo);

module.exports = router;
