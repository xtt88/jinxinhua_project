const { Router } = require("express");
const { authMiddleware } = require("../../middleware/auth.middleware");
const { adminMiddleware } = require("../../middleware/admin.middleware");
const adminAuthRoutes = require("./auth.routes");
const adminProductRoutes = require("./product.routes");
const adminSkuRoutes = require("./sku.routes");
const adminOrderRoutes = require("./order.routes");
const adminExportRoutes = require("./export.routes");
const shippersRoutes = require("../shippers.routes");
const uploadRoutes = require("../upload.routes");
const adminAuthController = require("../../controllers/admin/auth.controller");

const router = Router();

router.use("/auth", adminAuthRoutes);

router.get("/auth/me", authMiddleware, adminMiddleware, adminAuthController.getMe);

router.use(authMiddleware, adminMiddleware);

router.use("/products", adminProductRoutes);
router.use("/skus", adminSkuRoutes);
router.use("/orders", adminOrderRoutes);
router.use("/shippers", shippersRoutes);
router.use("/export", adminExportRoutes);
router.use("/upload", uploadRoutes);

module.exports = router;
