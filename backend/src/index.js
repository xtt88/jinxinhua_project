require("./config/env");

const app = require("./app");
const { getPool } = require("./config/database");
const { connectRedis, disconnectRedis } = require("./config/redis");

const port = Number(process.env.PORT) || 3000;

async function start() {
  try {
    await connectRedis();
  } catch (err) {
    console.warn("[redis] connect skipped:", err.message);
  }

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
      try {
        await disconnectRedis();
      } catch {
        // redis may not have been connected
      }
      process.exit(0);
    });
  }

  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
}

start();
