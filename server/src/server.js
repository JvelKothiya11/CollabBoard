import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";

const app = express();

app.use(helmet());
app.use(
    cors({
        origin: env.clientUrl,
        credentials: true,
    })
);
app.use(express.json());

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