const { Router } = require("express");
const shippersController = require("../controllers/shippers.controller");

const router = Router();

router.get("/", shippersController.getList);

module.exports = router;
