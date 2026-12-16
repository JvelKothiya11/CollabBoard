import { createClient } from "redis";
import { env } from "./env.js";

let mainClient = null;
let pubClient = null;
let subClient = null;

function createSafeClient(label) {
  const client = createClient({ url: env.redisUrl });
  client.on("error", (err) => {
    console.error(`Redis (${label}) error:`, err.message);
  });
  return client;
}

export async function connectRedis() {
  if (!env.redisUrl || env.nodeEnv === "test") {
    return null;
  }

  if (!mainClient) {
    mainClient = createSafeClient("main");
  }
  if (!mainClient.isOpen) {
    await mainClient.connect();
  }
  return mainClient;
}

export async function createRedisPubSubClients() {
  if (!env.redisUrl || env.nodeEnv === "test") {
    return { pubClient: null, subClient: null };
  }

  const base = await connectRedis();
  if (!base) {
    return { pubClient: null, subClient: null };
  }

  pubClient = base.duplicate();
  subClient = base.duplicate();
  pubClient.on("error", (err) =>
    console.error("Redis (pub) error:", err.message)
  );
  subClient.on("error", (err) =>
    console.error("Redis (sub) error:", err.message)
  );

  await Promise.all([pubClient.connect(), subClient.connect()]);
  return { pubClient, subClient };
}

export function getRedisClient() {
  return mainClient;
}

export function getRedisStatus() {
  if (!env.redisUrl || env.nodeEnv === "test") return "disabled";
  if (mainClient?.isReady) return "connected";
  return "disconnected";
}

export async function disconnectRedis() {
  const clients = [subClient, pubClient, mainClient].filter(Boolean);
  subClient = null;
  pubClient = null;
  mainClient = null;

  await Promise.allSettled(
    clients.map((c) => (c.isOpen ? c.quit() : Promise.resolve()))
  );
}
