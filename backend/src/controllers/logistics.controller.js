const logisticsService = require("../services/logistics.service");
const { kdniaoConfig } = require("../config/kdniao");

/**
 * 快递鸟在途监控回调（公开，需 DataSign 验签）
 * POST /api/logistics/kdn-callback
 */
async function kdnCallback(req, res, next) {
  try {
    const body = req.body || {};
    const result = await logisticsService.handleCallback(body);

    if (!result.success) {
      return res.status(400).json({
        EBusinessID: kdniaoConfig.eBusinessId || "",
        UpdateTime: new Date().toISOString(),
        Success: false,
        Reason: result.reason || "处理失败",
      });
    }

    res.json({
      EBusinessID: kdniaoConfig.eBusinessId || "",
      UpdateTime: new Date().toISOString(),
      Success: true,
      Reason: "",
    });
  } catch (err) {
    console.error("[logistics] kdnCallback error:", err.message);
    next(err);
  }
}

module.exports = {
  kdnCallback,
};
