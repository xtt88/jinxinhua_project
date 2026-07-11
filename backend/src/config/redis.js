require("./env");
const Redis = require("ioredis");

let client;

/**
 * 获取 Redis 客户端单例（lazyConnect，未配置时不阻塞启动）
 * @returns {import('ioredis').Redis | null}
 */
function getRedis() {
  if (process.env.REDIS_ENABLED === "false") {
    return null;
  }

  if (!client) {
    client = new Redis({
      host: process.env.REDIS_HOST || "127.0.0.1",
      port: Number(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      db: Number(process.env.REDIS_DB) || 0,
      lazyConnect: true,
      maxRetriesPerRequest: 3,
    });

    client.on("error", (err) => {
      console.error("[redis] connection error:", err.message);
    });
  }

  return client;
}

/**
 * 建立 Redis 连接（可选，index 启动时调用）
 */
async function connectRedis() {
  const redis = getRedis();
  if (!redis) {
    return null;
  }
  if (redis.status === "ready" || redis.status === "connecting") {
    return redis;
  }
  await redis.connect();
  return redis;
}

/**
 * 关闭 Redis 连接
 */
async function disconnectRedis() {
  if (client && client.status !== "end") {
    await client.quit();
    client = null;
  }
}

/** SKU 库存 Redis key */
function stockKey(skuId) {
  return `stock:sku:${skuId}`;
}

/**
 * 预扣库存（DECR，库存不足时回滚并返回 false）
 * @param {number} skuId
 * @param {number} quantity
 * @returns {Promise<boolean>}
 */
async function preDeductStock(skuId, quantity) {
  const redis = getRedis();
  if (!redis) {
    return true;
  }

  const key = stockKey(skuId);
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    return false;
  }

  await connectRedis();
  const remaining = await redis.decrby(key, qty);
  if (remaining < 0) {
    await redis.incrby(key, qty);
    return false;
  }
  return true;
}

/**
 * 归还预扣库存（取消订单 / 支付超时）
 * @param {number} skuId
 * @param {number} quantity
 */
async function releaseStock(skuId, quantity) {
  const redis = getRedis();
  if (!redis) {
    return;
  }

  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    return;
  }

  await connectRedis();
  await redis.incrby(stockKey(skuId), qty);
}

/**
 * 分布式锁（SET NX EX），Redis 不可用时视为获取成功（单机降级）
 * @param {string} key
 * @param {number} ttlSec
 * @returns {Promise<boolean>}
 */
async function acquireLock(key, ttlSec = 30) {
  const redis = getRedis();
  if (!redis) {
    return true;
  }
  await connectRedis();
  const result = await redis.set(key, "1", "EX", ttlSec, "NX");
  return result === "OK";
}

/**
 * 释放分布式锁
 * @param {string} key
 */
async function releaseLock(key) {
  const redis = getRedis();
  if (!redis) {
    return;
  }
  await connectRedis();
  await redis.del(key);
}

function logisticsRefreshLockKey(orderNo) {
  return `lock:logistics:refresh:${orderNo}`;
}

module.exports = {
  getRedis,
  connectRedis,
  disconnectRedis,
  stockKey,
  preDeductStock,
  releaseStock,
  acquireLock,
  releaseLock,
  logisticsRefreshLockKey,
};
