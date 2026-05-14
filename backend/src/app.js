require("./config/env");
const express = require("express");
const routes = require("./routes");


const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", routes);

app.use((req, res) => {
  res.status(404).json({ message: "Not Found" });
});

app.use((err, req, res, _next) => {
  const status = Number(err.status) || 500;
  const body = { message: err.message || "Internal Server Error" };
  if (err.errcode !== undefined) {
    body.errcode = err.errcode;
  }
  res.status(status).json(body);
});

module.exports = app;
