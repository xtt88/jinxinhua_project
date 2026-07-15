const { Router } = require("express");
const orderController = require("../../controllers/admin/order.controller");

const router = Router();

router.get("/", orderController.getList);
router.post("/:id/ship", orderController.shipOrder);
router.post("/:id/confirm-delivery", orderController.confirmDelivery);
router.get("/:id/logistics", orderController.getLogistics);
router.get("/:id", orderController.getDetail);

module.exports = router;
