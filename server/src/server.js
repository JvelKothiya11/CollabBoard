import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";

async function startServer() {
  await connectDB();
  app.listen(env.port, "0.0.0.0", () => {
    console.log(`Server running on port ${env.port} (${env.nodeEnv})`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});