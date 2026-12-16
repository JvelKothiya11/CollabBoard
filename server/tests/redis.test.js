import { describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import { HybridRedisStore } from "../src/middleware/rateLimiters.js";

describe("Redis Integration & Rate Limiter Store", () => {
  it("reports redis status cleanly in /api/v1/health", async () => {
    const res = await request(app).get("/api/v1/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, "ok");
    assert.equal(res.body.data.redis, "disabled");
  });

  it("increments, expires, decrements, and resets keys in Redis mode and memory fallback", async () => {
    const memStore = new HybridRedisStore({
      prefix: "test:mem:",
      getClient: () => null,
    });
    memStore.init({ windowMs: 10_000 });

    const m1 = await memStore.increment("1.2.3.4");
    const m2 = await memStore.increment("1.2.3.4");
    assert.equal(m1.totalHits, 1);
    assert.equal(m2.totalHits, 2);
    await memStore.resetKey("1.2.3.4");
    const m3 = await memStore.increment("1.2.3.4");
    assert.equal(m3.totalHits, 1);

    // Mock Redis v6 client
    const storeMap = new Map();
    const expiredCalls = [];
    const mockRedis = {
      isReady: true,
      async incr(key) {
        const next = (storeMap.get(key) || 0) + 1;
        storeMap.set(key, next);
        return next;
      },
      async decr(key) {
        const next = Math.max(0, (storeMap.get(key) || 0) - 1);
        storeMap.set(key, next);
        return next;
      },
      async pTTL(key) {
        return expiredCalls.some((c) => c.key === key) ? 9500 : -1;
      },
      async pExpire(key, ms) {
        expiredCalls.push({ key, ms });
        return 1;
      },
      async del(key) {
        storeMap.delete(key);
        return 1;
      },
    };

    const redisStore = new HybridRedisStore({
      prefix: "test:redis:",
      getClient: () => mockRedis,
    });
    redisStore.init({ windowMs: 10_000 });

    const r1 = await redisStore.increment("5.6.7.8");
    const r2 = await redisStore.increment("5.6.7.8");
    assert.equal(r1.totalHits, 1);
    assert.equal(r2.totalHits, 2);
    assert.equal(expiredCalls.length, 1);
    assert.equal(expiredCalls[0].key, "test:redis:5.6.7.8");
    assert.equal(expiredCalls[0].ms, 10_000);

    await redisStore.decrement("5.6.7.8");
    assert.equal(storeMap.get("test:redis:5.6.7.8"), 1);

    await redisStore.resetKey("5.6.7.8");
    assert.equal(storeMap.has("test:redis:5.6.7.8"), false);
  });
});
