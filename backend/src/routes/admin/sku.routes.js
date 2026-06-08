const { Router } = require("express");
const skuController = require("../../controllers/admin/product.controller");

const router = Router();

router.post("/", skuController.createSku);
router.put("/:id", skuController.updateSku);
router.delete("/:id", skuController.deleteSku);

module.exports = router;
