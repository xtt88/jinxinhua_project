const { Router } = require("express");
const orderController = require("../../controllers/admin/order.controller");

const router = Router();

router.get("/", orderController.getList);
router.get("/:id", orderController.getDetail);
router.patch("/:id/status", orderController.updateStatus);

module.exports = router;
