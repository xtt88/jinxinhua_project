const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const { ErrorCode } = require("../constants/errorCode");
const { fail } = require("../utils/response");

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

/**
 * 生成 products 子目录用的年月字符串，如 202506
 * @returns {string}
 */
function getYearMonth() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}${month}`;
}

/**
 * 解析并校验扩展名
 * @param {string} originalname
 * @returns {string | null}
 */
function resolveExtension(originalname) {
  const ext = path.extname(originalname || "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return null;
  }
  return ext;
}

const storage = multer.diskStorage({
  destination(req, _file, cb) {
    try {
      const uploadRoot = process.env.UPLOAD_DIR;
      if (!uploadRoot) {
        const err = new Error("服务器未配置 UPLOAD_DIR");
        err.status = 500;
        err.code = ErrorCode.INTERNAL_ERROR;
        return cb(err);
      }

      const yearMonth = getYearMonth();
      req.uploadYearMonth = yearMonth;

      const destDir = path.join(uploadRoot, "products", yearMonth);
      fs.mkdirSync(destDir, { recursive: true });
      cb(null, destDir);
    } catch (err) {
      cb(err);
    }
  },
  filename(_req, file, cb) {
    const ext = resolveExtension(file.originalname);
    if (!ext) {
      const err = new Error("仅支持 jpg、jpeg、png、webp 格式");
      err.status = 400;
      err.code = ErrorCode.UPLOAD_TYPE_INVALID;
      return cb(err);
    }
    cb(null, `${uuidv4()}${ext}`);
  },
});

const imageUpload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter(_req, file, cb) {
    const ext = resolveExtension(file.originalname);
    if (!ext) {
      const err = new Error("仅支持 jpg、jpeg、png、webp 格式");
      err.status = 400;
      err.code = ErrorCode.UPLOAD_TYPE_INVALID;
      return cb(err);
    }
    if (file.mimetype && !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error("仅支持 jpg、jpeg、png、webp 格式");
      err.status = 400;
      err.code = ErrorCode.UPLOAD_TYPE_INVALID;
      return cb(err);
    }
    cb(null, true);
  },
}).single("file");

/**
 * 包装 multer，将错误转为统一 JSON 响应
 */
function runImageUpload(req, res, next) {
  imageUpload(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err.code === "LIMIT_FILE_SIZE") {
      return fail(res, {
        code: ErrorCode.UPLOAD_SIZE_EXCEEDED,
        msg: "图片大小不能超过 5MB",
        httpStatus: 400,
      });
    }

    const status = Number(err.status) || 400;
    return fail(res, {
      code: err.code || ErrorCode.UPLOAD_FAILED,
      msg: err.message || "上传失败",
      httpStatus: status,
    });
  });
}

module.exports = {
  runImageUpload,
  getYearMonth,
};
