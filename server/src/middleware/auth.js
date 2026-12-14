import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { verifyAccessToken } from "../utils/tokens.js";
import { sanitizeUser } from "../services/auth.service.js";

export async function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new AppError("Authentication required", 401));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError("Authentication required", 401));
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    return next(new AppError("Invalid or expired access token", 401));
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    return next(new AppError("User no longer exists", 401));
  }

  req.user = sanitizeUser(user);
  next();
}