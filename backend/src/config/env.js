const path = require("path");
const dotenv = require("dotenv");

const envFile = path.resolve(__dirname, "..", "..", ".env");
dotenv.config({ path: envFile });

function getEnv(key, defaultValue) {
  const value = process.env[key];
  if (value === undefined || value === "") {
    return defaultValue;
  }
  return value;
}

module.exports = {
  envFile,
  getEnv,
};
