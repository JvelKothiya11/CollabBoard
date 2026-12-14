import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let details = err.details || null;

  if (err.code === 11000) {
    statusCode = 409;
    message = "Resource already exists";
    details = null;
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Database validation failed";
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource ID";
  } else if (!err.isOperational) {
    console.error("Unexpected error:", err);
    if (env.nodeEnv === "production") {
      message = "Internal server error";
    }
  }

  res.status(statusCode).json({
    success: false,
    data: null,
    error: {
      message,
      ...(details ? { details } : {}),
    },
  });
}