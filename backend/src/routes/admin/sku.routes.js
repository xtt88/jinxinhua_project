const { Router } = require("express");
const skuController = require("../../controllers/admin/product.controller");

const router = Router();

router.get("/", skuController.listSkus);
router.post("/", skuController.createSku);
router.put("/:id", skuController.updateSku);
router.delete("/:id", skuController.deleteSku);

module.exports = router;
