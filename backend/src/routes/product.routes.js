const { Router } = require("express");
const { authMiddleware } = require("../middleware/auth.middleware");
const productController = require("../controllers/product.controller");
const skuController = require("../controllers/sku.controller");

const router = Router();

router.get("/", productController.getList);

router.get(
  "/:productId/skus",
  authMiddleware,
  skuController.listByProduct
);
router.post(
  "/:productId/skus",
  authMiddleware,
  skuController.batchCreate
);

router.get("/:id", productController.getDetail);

router.post("/", authMiddleware, productController.createProduct);
router.put("/:id", authMiddleware, productController.updateProduct);
router.patch("/:id/status", authMiddleware, productController.updateProductStatus);
router.delete("/:id", authMiddleware, productController.deleteProduct);

module.exports = router;
