const { Router } = require("express");
const { authMiddleware } = require("../../middleware/auth.middleware");
const addressController = require("../../controllers/client/address.controller");

const router = Router();

router.use(authMiddleware);

router.get("/", addressController.getList);
router.post("/", addressController.create);
router.put("/:id/default", addressController.setDefault);
router.put("/:id", addressController.update);

module.exports = router;
