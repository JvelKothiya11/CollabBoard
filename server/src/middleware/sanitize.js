import { AppError } from "../utils/AppError.js";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function hasUnsafeKey(value, depth = 0) {
  if (!value || typeof value !== "object" || depth > 10) {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some((item) => hasUnsafeKey(item, depth + 1));
  }

  for (const key of Object.getOwnPropertyNames(value)) {
    if (
      key.startsWith("$") ||
      key.includes("[$") ||
      key.includes(".") ||
      FORBIDDEN_KEYS.has(key)
    ) {
      return true;
    }
    if (hasUnsafeKey(value[key], depth + 1)) {
      return true;
    }
  }

  return false;
}

export function rejectUnsafeMongoKeys(req, _res, next) {
  if (
    hasUnsafeKey(req.body) ||
    hasUnsafeKey(req.query) ||
    hasUnsafeKey(req.params)
  ) {
    return next(new AppError("Invalid characters in request payload", 400));
  }
  next();
}
