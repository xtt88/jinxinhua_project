const { Router } = require("express");
const logisticsController = require("../controllers/logistics.controller");

const router = Router();

/** 快递鸟在途监控推送回调（公开，无 JWT） */
router.post("/kdn-callback", logisticsController.kdnCallback);

module.exports = router;
