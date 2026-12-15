import { Card } from "../models/Card.js";
import { Comment } from "../models/Comment.js";
import { List } from "../models/List.js";
import { Notification } from "../models/Notification.js";
import { WorkspaceMember } from "../models/WorkspaceMember.js";
import { AppError } from "../utils/AppError.js";
import {
  POSITION_STEP,
  needsRebalance,
  rebalanceOrderedDocs,
} from "../utils/positioning.js";

export function formatCard(card, commentCount = 0) {
  return {
    id: card._id,
    boardId: card.boardId,
    listId: card.listId,
    title: card.title,
    description: card.description,
    position: card.position,
    dueDate: card.dueDate,
    reminderOffsetMinutes: card.reminderOffsetMinutes ?? null,
    reminderSentAt: card.reminderSentAt ?? null,
    labels: card.labels,
    assignees: card.assignees,
    checklist: card.checklist.map((item) => ({
      id: item._id,
      text: item.text,
      done: item.done,
    })),
    commentCount,
    archived: card.archived,
    createdAt: card.createdAt,
    updatedAt: card.updatedAt,
  };
}

function assertNoConflict(card, expectedUpdatedAt) {
  if (!expectedUpdatedAt) return;
  const expectedMs = new Date(expectedUpdatedAt).getTime();
  const actualMs = new Date(card.updatedAt).getTime();

  if (expectedMs !== actualMs) {
    throw new AppError(
      "Card was updated by someone else",
      409,
      { serverCard: formatCard(card) }
    );
  }
}

export async function createCard({ list, title, description }) {
  if (list.archived) {
    throw new AppError("Cannot add cards to an archived list", 400);
  }

  const lastCard = await Card.findOne({ listId: list._id, archived: false })
    .sort({ position: -1 })
    .select("position");

  const position = lastCard
    ? lastCard.position + POSITION_STEP
    : POSITION_STEP;

  const card = await Card.create({
    boardId: list.boardId,
    listId: list._id,
    title,
    description: description || "",
    position,
  });

  return formatCard(card);
}

export async function updateCard({ card, workspaceId, updates }) {
  assertNoConflict(card, updates.expectedUpdatedAt);

  if (updates.assignees !== undefined) {
    const uniqueAssignees = [...new Set(updates.assignees)];
    if (uniqueAssignees.length > 0) {
      const validCount = await WorkspaceMember.countDocuments({
        workspaceId,
        userId: { $in: uniqueAssignees },
      });
      if (validCount !== uniqueAssignees.length) {
        throw new AppError(
          "All assignees must be members of this workspace",
          400
        );
      }
    }
    card.assignees = uniqueAssignees;
  }

  if (updates.title !== undefined) card.title = updates.title;
  if (updates.description !== undefined) card.description = updates.description;
  if (updates.dueDate !== undefined) {
    card.dueDate = updates.dueDate ? new Date(updates.dueDate) : null;
    card.reminderSentAt = null;
    if (!card.dueDate) {
      card.reminderOffsetMinutes = null;
    }
  }
  if (updates.reminderOffsetMinutes !== undefined) {
    if (updates.reminderOffsetMinutes && !card.dueDate) {
      throw new AppError("Set a due date before enabling a reminder", 400);
    }
    card.reminderOffsetMinutes = updates.reminderOffsetMinutes;
    card.reminderSentAt = null;
  }
  if (updates.labels !== undefined) card.labels = updates.labels;
  if (updates.checklist !== undefined) card.checklist = updates.checklist;
  if (updates.archived !== undefined) card.archived = updates.archived;

  await card.save();
  const commentCount = await Comment.countDocuments({ cardId: card._id });
  return formatCard(card, commentCount);
}

export async function moveCard({ card, listId, position, expectedUpdatedAt }) {
  assertNoConflict(card, expectedUpdatedAt);

  const targetList = await List.findOne({
    _id: listId,
    boardId: card.boardId,
    archived: false,
  });

  if (!targetList) {
    throw new AppError("Target list not found on this board", 404);
  }

  card.listId = targetList._id;
  card.position = position;
  await card.save();

  const listCards = await Card.find({ listId: targetList._id, archived: false })
    .sort({ position: 1, _id: 1 })
    .select("position");

  let rebalanced = false;
  const commentCount = await Comment.countDocuments({ cardId: card._id });
  if (needsRebalance(listCards.map((c) => c.position))) {
    rebalanced = true;
    await rebalanceOrderedDocs(Card, {
      listId: targetList._id,
      archived: false,
    });
    const refreshed = await Card.findById(card._id);
    return { card: formatCard(refreshed, commentCount), rebalanced };
  }

  return { card: formatCard(card, commentCount), rebalanced };
}

export async function deleteCard(cardId) {
  await Promise.all([
    Notification.deleteMany({ cardId }),
    Comment.deleteMany({ cardId }),
    Card.findByIdAndDelete(cardId),
  ]);
}