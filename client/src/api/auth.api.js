import { apiClient } from "./client";

export async function loginRequest(payload) {
  const res = await apiClient.post("/auth/login", payload);
  return res.data.data;
}

export async function registerRequest(payload) {
  const res = await apiClient.post("/auth/register", payload);
  return res.data.data;
}

export async function getMeRequest() {
  const res = await apiClient.get("/auth/me");
  return res.data.data.user;
}

export async function forgotPasswordRequest(email) {
  const res = await apiClient.post("/auth/forgot-password", { email });
  return res.data.data;
}

export async function resetPasswordRequest({ token, password }) {
  const res = await apiClient.post("/auth/reset-password", { token, password });
  return res.data.data;
}

export function getApiErrorMessage(err, fallback = "Something went wrong") {
  const data = err?.response?.data;
  const details = data?.error?.details;
  if (Array.isArray(details) && details.length > 0) {
    return details[0].message;
  }
  return data?.error?.message || fallback;
}