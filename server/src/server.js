import http from "node:http";
import mongoose from "mongoose";
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import {
  createRedisPubSubClients,
  disconnectRedis,
} from "./config/redis.js";
import { startReminderScheduler } from "./jobs/reminderJob.js";
import { initSocketServer } from "./sockets/index.js";

async function startServer() {
  await connectDB();

  let pubClient = null;
  let subClient = null;
  try {
    const clients = await createRedisPubSubClients();
    pubClient = clients.pubClient;
    subClient = clients.subClient;
    if (pubClient && subClient) {
      console.log("Redis connected (Socket.IO adapter & rate limiter)");
    }
  } catch (err) {
    console.warn("Redis unavailable, running in single-node mode:", err.message);
  }

  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer, app, { pubClient, subClient });
  const schedulerTimer = startReminderScheduler();

  httpServer.listen(env.port, "0.0.0.0", () => {
    console.log(`Server running on port ${env.port} (${env.nodeEnv})`);
  });

  async function shutdown(signal) {
    console.log(`Received ${signal}, shutting down gracefully...`);
    if (schedulerTimer) clearInterval(schedulerTimer);
    await new Promise((resolve) => io.close(resolve));
    await disconnectRedis();
    await mongoose.connection.close();
    process.exit(0);
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
