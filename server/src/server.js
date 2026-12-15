import http from "node:http";
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { startReminderScheduler } from "./jobs/reminderJob.js";
import { initSocketServer } from "./sockets/index.js";

async function startServer() {
  await connectDB();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer, app);
  startReminderScheduler();

  httpServer.listen(env.port, "0.0.0.0", () => {
    console.log(`Server running on port ${env.port} (${env.nodeEnv})`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});