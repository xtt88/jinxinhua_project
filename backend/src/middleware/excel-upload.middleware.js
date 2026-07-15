const path = require("path");
const multer = require("multer");
const { ErrorCode } = require("../constants/errorCode");
const { fail } = require("../utils/response");

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".xlsx", ".xls"]);

const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      const err = new Error("仅支持 xlsx、xls 格式");
      err.status = 400;
      err.code = ErrorCode.UPLOAD_TYPE_INVALID;
      return cb(err);
    }
    cb(null, true);
  },
}).single("file");

function runExcelUpload(req, res, next) {
  excelUpload(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err.code === "LIMIT_FILE_SIZE") {
      return fail(res, {
        code: ErrorCode.UPLOAD_SIZE_EXCEEDED,
        msg: "Excel 文件大小不能超过 10MB",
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
  runExcelUpload,
};
