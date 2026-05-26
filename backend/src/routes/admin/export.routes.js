const { Router } = require("express");
const exportController = require("../../controllers/admin/export.controller");

const router = Router();

router.get("/products", exportController.exportProducts);
router.get("/orders", exportController.exportOrders);

module.exports = router;
