import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notification.service.js";

export async function listNotificationsHandler(req, res) {
  const unreadOnly = req.query.unreadOnly === "true";
  const limit = req.query.limit ? Number(req.query.limit) : 30;

  const data = await listUserNotifications(req.user.id, {
    unreadOnly,
    limit,
  });

  res.status(200).json({
    success: true,
    data,
    error: null,
  });
}

export async function markReadHandler(req, res) {
  const data = await markNotificationRead({
    notificationId: req.params.id,
    userId: req.user.id,
  });

  res.status(200).json({
    success: true,
    data,
    error: null,
  });
}

export async function markAllReadHandler(req, res) {
  const data = await markAllNotificationsRead(req.user.id);

  res.status(200).json({
    success: true,
    data,
    error: null,
  });
}
