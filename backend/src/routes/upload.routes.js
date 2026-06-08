const { Router } = require("express");
const { authMiddleware } = require("../middleware/auth.middleware");
const { runImageUpload } = require("../middleware/upload.middleware");
const uploadController = require("../controllers/upload.controller");

const router = Router();

router.post(
  "/image",
  authMiddleware,
  runImageUpload,
  uploadController.uploadImage
);

module.exports = router;
