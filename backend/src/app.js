require("./config/env");
const express = require("express");
const routes = require("./routes");
const { errorHandler } = require("./middleware/errorHandler");
const { fail } = require("./utils/response");
const { ErrorCode } = require("./constants/errorCode");

const app = express();

/** 本地 B 端（Vite 5173 → API 3000）跨域 */
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    (origin.startsWith("http://localhost:") ||
      origin.startsWith("http://127.0.0.1:"))
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Admin-Host"
    );
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    );
  }
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", routes);

app.use((req, res) => {
  fail(res, {
    code: ErrorCode.NOT_FOUND,
    msg: "Not Found",
    httpStatus: 404,
  });
});

app.use(errorHandler);

module.exports = app;
