const { Router } = require("express");
const authController = require("../../controllers/admin/auth.controller");

const router = Router();

router.post("/login", authController.login);

module.exports = router;
