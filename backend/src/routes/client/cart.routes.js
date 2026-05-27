const { Router } = require("express");
const { authMiddleware } = require("../../middleware/auth.middleware");
const cartController = require("../../controllers/client/cart.controller");

const router = Router();

router.use(authMiddleware);

router.get("/", cartController.getList);
router.post("/", cartController.addItem);
router.put("/:id", cartController.updateItem);
router.delete("/:id", cartController.removeItem);

module.exports = router;
