const { Router } = require("express");
const productController = require("../../controllers/client/product.controller");

const router = Router();

router.get("/categories/tree", productController.getCategoryTree);
router.get("/", productController.getList);
router.get("/:id", productController.getDetail);

module.exports = router;
