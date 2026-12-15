import { apiClient } from "./client";

export async function listNotificationsRequest({
  unreadOnly = false,
  limit = 40,
} = {}) {
  const res = await apiClient.get("/notifications", {
    params: {
      limit,
      ...(unreadOnly ? { unreadOnly: true } : {}),
    },
  });
  return res.data.data;
}

export async function markNotificationReadRequest(notificationId) {
  const res = await apiClient.patch(`/notifications/${notificationId}/read`);
  return res.data.data;
}

export async function markAllNotificationsReadRequest() {
  const res = await apiClient.post("/notifications/read-all");
  return res.data.data;
}
