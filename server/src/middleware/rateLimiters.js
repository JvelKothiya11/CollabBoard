import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

function buildLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.nodeEnv === "test",
    message: {
      success: false,
      data: null,
      error: { message },
    },
  });
}

export const apiLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: "Too many requests, please slow down",
});

export const authLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many auth requests, please try again later",
});

export const inviteLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many workspace invites sent, please try again later",
});

export const searchLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many search requests, please wait a moment",
});
