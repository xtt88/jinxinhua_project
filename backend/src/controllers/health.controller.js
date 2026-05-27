const { success } = require("../utils/response");
const healthModel = require("../models/health.model");

async function getHealth(req, res, next) {
  try {
    success(res, {
      status: "ok",
      uptime: process.uptime(),
    });
  } catch (err) {
    next(err);
  }
}

async function getDbHealth(req, res, next) {
  try {
    const row = await healthModel.pingDatabase();
    success(res, {
      status: "ok",
      database: row,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getHealth,
  getDbHealth,
};
