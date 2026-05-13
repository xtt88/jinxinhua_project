require("dotenv").config();

const app = require("./app");
const { getPool } = require("./config/database");

const port = Number(process.env.PORT) || 3000;

const server = app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});

async function gracefulShutdown(signal) {
  console.log(`${signal} received, closing...`);
  server.close(async () => {
    try {
      const pool = getPool();
      await pool.end();
    } catch {
      // pool may not have been created
    }
    process.exit(0);
  });
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
