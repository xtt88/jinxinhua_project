require("./config/env");
const express = require("express");
const routes = require("./routes");
const { errorHandler } = require("./middleware/errorHandler");
const { fail } = require("./utils/response");
const { ErrorCode } = require("./constants/errorCode");

const app = express();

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
