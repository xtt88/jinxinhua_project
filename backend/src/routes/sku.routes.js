const { Router } = require("express");
const { authMiddleware } = require("../middleware/auth.middleware");
const skuController = require("../controllers/sku.controller");

const router = Router();

router.use(authMiddleware);

router.put("/:id", skuController.updateSku);
router.delete("/:id", skuController.deleteSku);

module.exports = router;
