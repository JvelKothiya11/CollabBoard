import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import authRoutes from "./routes/auth.routes.js";
import boardRoutes from "./routes/board.routes.js";
import cardRoutes from "./routes/card.routes.js";
import commentRoutes from "./routes/comment.routes.js";
import listRoutes from "./routes/list.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import workspaceRoutes from "./routes/workspace.routes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

app.get("/api/v1/health", (_req, res) => {
  const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
  const database = dbStates[mongoose.connection.readyState] || "unknown";

  res.status(200).json({
    success: true,
    data: {
      status: "ok",
      environment: env.nodeEnv,
      database,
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