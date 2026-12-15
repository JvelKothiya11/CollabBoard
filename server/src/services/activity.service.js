import { Activity } from "../models/Activity.js";
import { emitBoardEvent } from "../sockets/emitter.js";

export function formatActivity(activity) {
  const actor = activity.actorId;
  const isPopulated = actor && typeof actor === "object" && "name" in actor;

  return {
    id: activity._id,
    boardId: activity.boardId,
    cardId: activity.cardId || null,
    actorId: isPopulated ? actor._id : actor,
    actor: isPopulated
      ? {
          id: actor._id,
          name: actor.name,
          avatarUrl: actor.avatarUrl || "",
        }
      : null,
    action: activity.action,
    meta: activity.meta || {},
    createdAt: activity.createdAt,
  };
}

export async function recordActivity({
  boardId,
  cardId = null,
  actorId,
  action,
  meta = {},
}) {
  const activity = await Activity.create({
    boardId,
    cardId,
    actorId,
    action,
    meta,
  });

  await activity.populate("actorId", "name avatarUrl");
  return formatActivity(activity);
}

export async function logBoardActivity(
  req,
  { boardId, cardId = null, action, meta = {} }
) {
  const activity = await recordActivity({
    boardId,
    cardId,
    actorId: req.user.id,
    action,
    meta,
  });

  emitBoardEvent(req, boardId, "activity:added", { activity });
  return activity;
}

export async function listBoardActivity(
  boardId,
  { limit = 30, before = null } = {}
) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const filter = { boardId };

  if (before) {
    filter._id = { $lt: before };
  }

  const rows = await Activity.find(filter)
    .sort({ _id: -1 })
    .limit(safeLimit + 1)
    .populate("actorId", "name avatarUrl");

  const hasMore = rows.length > safeLimit;
  const items = hasMore ? rows.slice(0, safeLimit) : rows;
  const nextCursor = hasMore ? String(items[items.length - 1]._id) : null;

  return {
    activities: items.map(formatActivity),
    hasMore,
    nextCursor,
  };
}
