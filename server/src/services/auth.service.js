import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { PasswordResetToken } from "../models/PasswordResetToken.js";
import { RefreshToken } from "../models/RefreshToken.js";
import { AppError } from "../utils/AppError.js";
import { sendPasswordResetEmail } from "../utils/mailer.js";
import { acceptWorkspaceInviteToken } from "./workspace.service.js";
import {
  getRefreshExpiryDate,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../utils/tokens.js";

// Precomputed cost-12 hash so invalid-email logins spend the same CPU time as valid ones
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  crypto.randomBytes(16).toString("hex"),
  12
);

export function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  };
}

export async function issueAuthSession(userId) {
  const accessToken = signAccessToken(userId);
  const refreshToken = signRefreshToken(userId);

  await RefreshToken.create({
    userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: getRefreshExpiryDate(),
  });

  return { accessToken, refreshToken };
}

export async function registerUser({ name, email, password, inviteToken }) {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError("Email is already registered", 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash });

  if (inviteToken) {
    await acceptWorkspaceInviteToken({ user, inviteToken });
  }

  const { accessToken, refreshToken } = await issueAuthSession(user._id);

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new AppError("Invalid email or password", 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  const { accessToken, refreshToken } = await issueAuthSession(user._id);

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
}

export async function refreshAuthSession(rawRefreshToken) {
  if (!rawRefreshToken) {
    throw new AppError("Refresh token missing", 401);
  }

  try {
    verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError("Invalid or expired refresh token", 401);
  }

  const tokenHash = hashToken(rawRefreshToken);
  const storedToken = await RefreshToken.findOne({ tokenHash });

  if (!storedToken) {
    throw new AppError("Invalid refresh token", 401);
  }

  // Reuse detection: an already-revoked token was replayed
  if (storedToken.revokedAt) {
    await RefreshToken.updateMany(
      { userId: storedToken.userId, revokedAt: null },
      { revokedAt: new Date() }
    );
    throw new AppError("Refresh token reuse detected. Please log in again.", 401);
  }

  if (storedToken.expiresAt <= new Date()) {
    throw new AppError("Refresh token expired", 401);
  }

  const user = await User.findById(storedToken.userId);
  if (!user) {
    throw new AppError("User no longer exists", 401);
  }

  const { accessToken, refreshToken: newRefreshToken } = await issueAuthSession(
    user._id
  );

  storedToken.revokedAt = new Date();
  storedToken.replacedByTokenHash = hashToken(newRefreshToken);
  await storedToken.save();

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken: newRefreshToken,
  };
}

export async function logoutUser(rawRefreshToken) {
  if (!rawRefreshToken) {
    return;
  }

  await RefreshToken.updateOne(
    { tokenHash: hashToken(rawRefreshToken), revokedAt: null },
    { revokedAt: new Date() }
  );
}

const RESET_TTL_MS = 30 * 60 * 1000;

export async function requestPasswordReset(email) {
  const user = await User.findOne({ email });
  if (!user) return;

  await PasswordResetToken.deleteMany({ userId: user._id, usedAt: null });

  const rawToken = crypto.randomBytes(32).toString("hex");
  await PasswordResetToken.create({
    userId: user._id,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + RESET_TTL_MS),
  });

  const resetUrl = `${env.clientUrl}/reset-password?token=${encodeURIComponent(
    rawToken
  )}`;

  try {
    await sendPasswordResetEmail({
      to: user.email,
      recipientName: user.name,
      resetUrl,
    });
  } catch (err) {
    console.error("Failed to send password reset email:", err.message);
  }
}

export async function resetPasswordWithToken({ token, password }) {
  const tokenHash = hashToken(token);
  const candidate = await PasswordResetToken.findOne({
    tokenHash,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!candidate) {
    throw new AppError("Reset link is invalid or has expired", 400);
  }

  const user = await User.findById(candidate.userId).select("+passwordHash");
  if (!user) {
    throw new AppError("User no longer exists", 404);
  }

  const isSamePassword = await bcrypt.compare(password, user.passwordHash);
  if (isSamePassword) {
    const updated = await PasswordResetToken.findByIdAndUpdate(
      candidate._id,
      { $inc: { attempts: 1 } },
      { returnDocument: "after" }
    );
    if (updated && updated.attempts >= 3) {
      await PasswordResetToken.updateOne(
        { _id: candidate._id, usedAt: null },
        { $set: { usedAt: new Date() } }
      );
      throw new AppError("Reset link is invalid or has expired", 400);
    }
    throw new AppError("Please choose a different password", 400);
  }

  const claimed = await PasswordResetToken.findOneAndUpdate(
    {
      _id: candidate._id,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { usedAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!claimed) {
    throw new AppError("Reset link is invalid or has expired", 400);
  }

  user.passwordHash = await bcrypt.hash(password, 12);
  await user.save();

  // Invalidate all active refresh sessions so stolen tokens stop working
  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { revokedAt: new Date() }
  );
}