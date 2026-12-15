import { Notification } from "../models/Notification.js";
import { WorkspaceMember } from "../models/WorkspaceMember.js";
import { emitUserEvent } from "../sockets/emitter.js";
import { AppError } from "../utils/AppError.js";

export function formatNotification(doc) {
  const actor = doc.actorId;
  const isPopulated = actor && typeof actor === "object" && "name" in actor;

  return {
    id: doc._id,
    recipientId: doc.recipientId,
    actorId: isPopulated ? actor._id : actor,
    actor: isPopulated
      ? {
          id: actor._id,
          name: actor.name,
          avatarUrl: actor.avatarUrl || "",
        }
      : null,
    workspaceId: doc.workspaceId,
    boardId: doc.boardId || null,
    cardId: doc.cardId || null,
    commentId: doc.commentId || null,
    type: doc.type,
    meta: doc.meta || {},
    readAt: doc.readAt,
    createdAt: doc.createdAt,
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function extractMentionedUserIds({ text, workspaceId }) {
  if (!text || !text.includes("@")) return [];

  const members = await WorkspaceMember.find({ workspaceId }).populate(
    "userId",
    "name"
  );

  const mentioned = [];
  for (const member of members) {
    const name = member.userId?.name?.trim();
    if (!name) continue;
    const pattern = new RegExp(
      `(?:^|\\s)@${escapeRegex(name)}(?![A-Za-z0-9_])`,
      "i"
    );
    if (pattern.test(text)) {
      mentioned.push(String(member.userId._id));
    }
  }

  return mentioned;
}

export async function createNotificationsForUsers(
  req,
  {
    recipientIds = [],
    actorId,
    workspaceId,
    boardId = null,
    cardId = null,
    commentId = null,
    type,
    meta = {},
  }
) {
  const uniqueRecipients = [
    ...new Set(recipientIds.map(String).filter((id) => id && id !== String(actorId))),
  ];
  if (uniqueRecipients.length === 0) return [];

  const createdDocs = await Notification.insertMany(
    uniqueRecipients.map((recipientId) => ({
      recipientId,
      actorId,
      workspaceId,
      boardId,
      cardId,
      commentId,
      type,
      meta,
    }))
  );

  const populatedDocs = await Notification.find({
    _id: { $in: createdDocs.map((d) => d._id) },
  }).populate("actorId", "name avatarUrl");

  const formatted = populatedDocs.map(formatNotification);
  for (const notification of formatted) {
    emitUserEvent(req, notification.recipientId, "notification:new", {
      notification,
    });
  }

  return formatted;
}

export async function listUserNotifications(
  userId,
  { unreadOnly = false, limit = 30 } = {}
) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const filter = { recipientId: userId };
  if (unreadOnly) {
    filter.readAt = null;
  }

  const [rows, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ _id: -1 })
      .limit(safeLimit)
      .populate("actorId", "name avatarUrl"),
    Notification.countDocuments({ recipientId: userId, readAt: null }),
  ]);

  return {
    notifications: rows.map(formatNotification),
    unreadCount,
  };
}

export async function markNotificationRead({ notificationId, userId }) {
  const doc = await Notification.findById(notificationId).populate(
    "actorId",
    "name avatarUrl"
  );
  if (!doc) {
    throw new AppError("Notification not found", 404);
  }
  if (String(doc.recipientId) !== String(userId)) {
    throw new AppError("You do not have access to this notification", 403);
  }

  if (!doc.readAt) {
    doc.readAt = new Date();
    await doc.save();
  }

  const unreadCount = await Notification.countDocuments({
    recipientId: userId,
    readAt: null,
  });

  return {
    notification: formatNotification(doc),
    unreadCount,
  };
}

export async function markAllNotificationsRead(userId) {
  await Notification.updateMany(
    { recipientId: userId, readAt: null },
    { $set: { readAt: new Date() } }
  );

  return { unreadCount: 0 };
}
