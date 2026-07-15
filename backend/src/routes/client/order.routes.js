const { Router } = require("express");
const { authMiddleware } = require("../../middleware/auth.middleware");
const orderController = require("../../controllers/client/order.controller");

const router = Router();

router.post("/pay-notify", orderController.payNotify);

router.use(authMiddleware);

router.get("/", orderController.getList);
router.post("/", orderController.createOrder);
router.get("/:id/logistics", orderController.getLogistics);
router.get("/:id", orderController.getDetail);
router.post("/:id/cancel", orderController.cancelOrder);

module.exports = router;
