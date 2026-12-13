import { registerUser } from "../services/auth.service.js";
import { getRefreshCookieOptions } from "../utils/tokens.js";

export async function register(req, res) {
  const { user, accessToken, refreshToken } = await registerUser(req.body);

  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

  res.status(201).json({
    success: true,
    data: { user, accessToken },
    error: null,
  });
}