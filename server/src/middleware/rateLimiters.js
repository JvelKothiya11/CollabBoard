import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { getRedisClient } from "../config/redis.js";

export class HybridRedisStore {
  constructor({ prefix = "rl:", getClient = getRedisClient } = {}) {
    this.prefix = prefix;
    this.getClient = getClient;
    this.localKeys = false;
    this.windowMs = 60 * 1000;
    this.memoryHits = new Map();
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  async increment(key) {
    const client = this.getClient();
    const fullKey = `${this.prefix}${key}`;

    if (client?.isReady) {
      const totalHits = await client.incr(fullKey);
      let ttlMs = await client.pTTL(fullKey);
      if (ttlMs < 0) {
        await client.pExpire(fullKey, this.windowMs);
        ttlMs = this.windowMs;
      }
      return {
        totalHits,
        resetTime: new Date(Date.now() + ttlMs),
      };
    }

    // Fallback when Redis is disabled (CI/tests) or reconnecting
    const now = Date.now();
    const existing = this.memoryHits.get(fullKey);
    if (!existing || existing.resetAt <= now) {
      const resetAt = now + this.windowMs;
      this.memoryHits.set(fullKey, { hits: 1, resetAt });
      return { totalHits: 1, resetTime: new Date(resetAt) };
    }
    existing.hits += 1;
    return { totalHits: existing.hits, resetTime: new Date(existing.resetAt) };
  }

  async decrement(key) {
    const client = this.getClient();
    const fullKey = `${this.prefix}${key}`;

    if (client?.isReady) {
      await client.decr(fullKey);
      return;
    }

    const existing = this.memoryHits.get(fullKey);
    if (existing && existing.hits > 0) {
      existing.hits -= 1;
    }
  }

  async resetKey(key) {
    const client = this.getClient();
    const fullKey = `${this.prefix}${key}`;

    if (client?.isReady) {
      await client.del(fullKey);
      return;
    }

    this.memoryHits.delete(fullKey);
  }
}

function buildLimiter({ prefix, windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    store: new HybridRedisStore({ prefix }),
    skip: () => env.nodeEnv === "test",
    message: {
      success: false,
      data: null,
      error: { message },
    },
  });
}

export const apiLimiter = buildLimiter({
  prefix: "rl:api:",
  windowMs: 60 * 1000,
  max: 120,
  message: "Too many requests, please slow down",
});

export const authLimiter = buildLimiter({
  prefix: "rl:auth:",
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many auth requests, please try again later",
});

export const inviteLimiter = buildLimiter({
  prefix: "rl:invite:",
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many workspace invites sent, please try again later",
});

export const searchLimiter = buildLimiter({
  prefix: "rl:search:",
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many search requests, please wait a moment",
});
