import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function signAccessToken(userId) {
  return jwt.sign(
    { sub: String(userId), jti: crypto.randomUUID() },
     env.jwtAccessSecret, 
    { expiresIn: env.jwtAccessExpiresIn,}
  );
}

export function signRefreshToken(userId) {
  return jwt.sign(
    { sub: String(userId), jti: crypto.randomUUID() },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtAccessSecret);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.jwtRefreshSecret);
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function getRefreshExpiryDate() {
  return new Date(Date.now() + SEVEN_DAYS_MS);
}

function getBaseCookieOptions() {
  const isProd = env.nodeEnv === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/api/v1/auth",
  };
}

export function getRefreshCookieOptions() {
  return {
    ...getBaseCookieOptions(),
    maxAge: SEVEN_DAYS_MS,
  };
}

export function getClearRefreshCookieOptions() {
  return getBaseCookieOptions();
}