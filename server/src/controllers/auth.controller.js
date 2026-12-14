import {
  loginUser,
  logoutUser,
  refreshAuthSession,
  registerUser,
} from "../services/auth.service.js";
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
} from "../utils/tokens.js";

export async function register(req, res) {
  const { user, accessToken, refreshToken } = await registerUser(req.body);

  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

  res.status(201).json({
    success: true,
    data: { user, accessToken },
    error: null,
  });
}

export async function login(req, res) {
  const { user, accessToken, refreshToken } = await loginUser(req.body);

  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

  res.status(200).json({
    success: true,
    data: { user, accessToken },
    error: null,
  });
}

export async function refresh(req, res) {
  try {
    const { user, accessToken, refreshToken } = await refreshAuthSession(
      req.cookies?.refreshToken
    );

    res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

    res.status(200).json({
      success: true,
      data: { user, accessToken },
      error: null,
    });
  } catch (err) {
    res.clearCookie("refreshToken", getClearRefreshCookieOptions());
    throw err;
  }
}

export async function logout(req, res) {
  await logoutUser(req.cookies?.refreshToken);

  res.clearCookie("refreshToken", getClearRefreshCookieOptions());

  res.status(200).json({
    success: true,
    data: { message: "Logged out successfully" },
    error: null,
  });
}

export function me(req, res) {
  res.status(200).json({
    success: true,
    data: { user: req.user },
    error: null,
  });
}