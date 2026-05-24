const { Router } = require("express");
const { authMiddleware } = require("../middleware/auth.middleware");
const categoryController = require("../controllers/category.controller");

const router = Router();

router.use(authMiddleware);

router.get("/", categoryController.getTree);
router.post("/", categoryController.createCategory);
router.put("/:id", categoryController.updateCategory);
router.delete("/:id", categoryController.deleteCategory);

module.exports = router;
