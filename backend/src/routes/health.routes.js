const { Router } = require("express");
const healthController = require("../controllers/health.controller");

const router = Router();

router.get("/health", healthController.getHealth);
router.get("/health/db", healthController.getDbHealth);

module.exports = router;
