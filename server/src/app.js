import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { getRedisStatus } from "./config/redis.js";
import authRoutes from "./routes/auth.routes.js";
import boardRoutes from "./routes/board.routes.js";
import cardRoutes from "./routes/card.routes.js";
import commentRoutes from "./routes/comment.routes.js";
import listRoutes from "./routes/list.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import workspaceRoutes from "./routes/workspace.routes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { apiLimiter } from "./middleware/rateLimiters.js";
import { rejectUnsafeMongoKeys } from "./middleware/sanitize.js";

const app = express();

app.set("trust proxy", env.nodeEnv === "production" ? 1 : false);
app.disable("x-powered-by");

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "same-site" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  })
);
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: "64kb" }));
app.use(cookieParser());
app.use(rejectUnsafeMongoKeys);
app.use("/api/v1", apiLimiter);

app.get("/api/v1/health", (_req, res) => {
  const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
  const database = dbStates[mongoose.connection.readyState] || "unknown";

  res.status(200).json({
    success: true,
    data: {
      status: "ok",
      environment: env.nodeEnv,
      database,
      redis: getRedisStatus(),
    },
    error: null,
  });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/boards", boardRoutes);
app.use("/api/v1/cards", cardRoutes);
app.use("/api/v1/comments", commentRoutes);
app.use("/api/v1/lists", listRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/workspaces", workspaceRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;