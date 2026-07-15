const { Router } = require("express");
const productController = require("../../controllers/admin/product.controller");
const { runExcelUpload } = require("../../middleware/excel-upload.middleware");

const router = Router();

router.get("/categories/tree", productController.getCategoryTree);
router.post("/categories", productController.createCategory);
router.put("/categories/:id", productController.updateCategory);
router.delete("/categories/:id", productController.deleteCategory);

router.get("/", productController.getList);
router.post("/", productController.createProduct);
router.get("/batch-import/template", productController.downloadImportTemplate);
router.post("/batch-import", runExcelUpload, productController.batchImport);
router.post("/batch-delete", productController.batchDeleteProducts);

router.get("/:productId/skus", productController.listSkusByProduct);
router.post("/:productId/skus", productController.batchCreateSkus);

router.get("/:id", productController.getDetail);
router.put("/:id", productController.updateProduct);
router.patch("/:id/status", productController.updateProductStatus);
router.delete("/:id", productController.deleteProduct);

module.exports = router;
