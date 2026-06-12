const path = require("path");
const { ErrorCode } = require("../constants/errorCode");
const { fail } = require("../utils/response");

/**
 * 拼接对外访问的图片 URL
 * @param {string} yearMonth
 * @param {string} filename
 * @returns {string}
 */
function buildFileUrl(yearMonth, filename) {
  const baseUrl = (process.env.BASE_URL || "").replace(/\/$/, "");
  return `${baseUrl}/uploads/products/${yearMonth}/${filename}`;
}

/**
 * POST /api/upload/image — 上传单张商品图片
 */
function uploadImage(req, res, next) {
  try {
    if (!req.file) {
      return fail(res, {
        code: ErrorCode.UPLOAD_FILE_REQUIRED,
        msg: "请选择要上传的图片（字段名 file）",
      });
    }

    const baseUrl = process.env.BASE_URL;
    if (!baseUrl) {
      return fail(res, {
        code: ErrorCode.INTERNAL_ERROR,
        msg: "服务器未配置 BASE_URL",
        httpStatus: 500,
      });
    }

    const yearMonth =
      req.uploadYearMonth ||
      path.basename(path.dirname(req.file.path));
    const fileUrl = buildFileUrl(yearMonth, req.file.filename);

    res.json({
      code: 0,
      data: { fileUrl },
      message: "ok",
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  uploadImage,
  buildFileUrl,
};
