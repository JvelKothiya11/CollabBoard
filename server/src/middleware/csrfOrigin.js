import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

function parseOrigin(urlValue) {
  try {
    return new URL(urlValue).origin;
  } catch {
    return null;
  }
}

export function verifyTrustedOrigin(req, _res, next) {
  const allowedOrigin = parseOrigin(env.clientUrl);
  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;

  if (originHeader) {
    const requestOrigin = parseOrigin(originHeader);
    if (!requestOrigin || requestOrigin !== allowedOrigin) {
      return next(new AppError("Untrusted request origin", 403));
    }
    return next();
  }

  if (refererHeader) {
    const refererOrigin = parseOrigin(refererHeader);
    if (!refererOrigin || refererOrigin !== allowedOrigin) {
      return next(new AppError("Untrusted request origin", 403));
    }
  }

  next();
}
