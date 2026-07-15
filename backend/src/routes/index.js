const { Router } = require("express");
const healthRoutes = require("./health.routes");
const logisticsRoutes = require("./logistics.routes");
const clientAuthRoutes = require("./client/auth.routes");
const clientProductRoutes = require("./client/product.routes");
const clientCartRoutes = require("./client/cart.routes");
const clientOrderRoutes = require("./client/order.routes");
const clientAddressRoutes = require("./client/address.routes");
const shippersRoutes = require("./shippers.routes");
const uploadRoutes = require("./upload.routes");
const adminRoutes = require("./admin");

/**
 * 按域名分流：api.jinxinhua.cn → C 端，admin.jinxinhua.cn → B 端
 * 两域路径均为 /api/products 等，不含 /client/ 或 /admin/ 前缀
 */
function isAdminHost(req) {
  if (req.get("x-admin-host") === "1") {
    return true;
  }
  const host = (req.hostname || req.get("host") || "")
    .split(":")[0]
    .toLowerCase();
  return host === "admin.jinxinhua.cn";
}

function createClientRouter() {
  const router = Router();
  router.use(healthRoutes);
  router.use("/auth", clientAuthRoutes);
  router.use("/products", clientProductRoutes);
  router.use("/cart", clientCartRoutes);
  router.use("/orders", clientOrderRoutes);
  router.use("/user/addresses", clientAddressRoutes);
  router.use("/shippers", shippersRoutes);
  router.use("/upload", uploadRoutes);
  return router;
}

function createAdminRouter() {
  const router = Router();
  router.use(healthRoutes);
  router.use(adminRoutes);
  return router;
}

const clientRouter = createClientRouter();
const adminRouter = createAdminRouter();

const router = Router();

/** 快递鸟回调等跨 C/B 域名的公开接口，需在 Host 分流之前挂载 */
router.use("/logistics", logisticsRoutes);

router.use((req, res, next) => {
  if (isAdminHost(req)) {
    return adminRouter(req, res, next);
  }
  return clientRouter(req, res, next);
});

module.exports = router;
