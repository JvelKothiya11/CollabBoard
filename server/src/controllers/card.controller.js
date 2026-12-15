import { List } from "../models/List.js";
import { logBoardActivity } from "../services/activity.service.js";
import { createNotificationsForUsers } from "../services/notification.service.js";
import {
  createCard,
  deleteCard,
  moveCard,
  updateCard,
} from "../services/card.service.js";
import { emitBoardEvent } from "../sockets/emitter.js";

export async function createCardHandler(req, res) {
  const card = await createCard({
    list: req.list,
    title: req.body.title,
    description: req.body.description,
  });
  emitBoardEvent(req, req.board._id, "card:created", { card });
  await logBoardActivity(req, {
    boardId: req.board._id,
    cardId: card.id,
    action: "card.created",
    meta: { cardTitle: card.title, listTitle: req.list.title },
  });

  res.status(201).json({
    success: true,
    data: { card },
    error: null,
  });
}

export async function updateCardHandler(req, res) {
  const prevAssignees = new Set((req.card.assignees || []).map(String));
  const card = await updateCard({
    card: req.card,
    workspaceId: req.board.workspaceId,
    updates: req.body,
  });
  emitBoardEvent(req, req.board._id, "card:updated", { card });
  const fields = Object.keys(req.body).filter(
    (k) => k !== "expectedUpdatedAt"
  );
  await logBoardActivity(req, {
    boardId: req.board._id,
    cardId: card.id,
    action: "card.updated",
    meta: {
      cardTitle: card.title,
      archived: req.body.archived,
      fields,
    },
  });

  if (req.body.assignees !== undefined) {
    const addedAssignees = (card.assignees || [])
      .map(String)
      .filter((id) => !prevAssignees.has(id));
    if (addedAssignees.length > 0) {
      await createNotificationsForUsers(req, {
        recipientIds: addedAssignees,
        actorId: req.user.id,
        workspaceId: req.board.workspaceId,
        boardId: req.board._id,
        cardId: card.id,
        type: "assigned",
        meta: {
          cardTitle: card.title,
          boardTitle: req.board.title,
        },
      });
    }
  }

  res.status(200).json({
    success: true,
    data: { card },
    error: null,
  });
}

export async function moveCardHandler(req, res) {
  const fromListId = String(req.card.listId);
  const result = await moveCard({
    card: req.card,
    listId: req.body.listId,
    position: req.body.position,
    expectedUpdatedAt: req.body.expectedUpdatedAt,
  });

  emitBoardEvent(req, req.board._id, "card:moved", {
    card: result.card,
    fromListId,
    toListId: String(result.card.listId),
    rebalanced: result.rebalanced,
  });  

  const toListId = String(result.card.listId);
  if (fromListId !== toListId) {
    const lists = await List.find({
      _id: { $in: [fromListId, toListId] },
    }).select("title");
    const titleById = new Map(lists.map((l) => [String(l._id), l.title]));

    await logBoardActivity(req, {
      boardId: req.board._id,
      cardId: result.card.id,
      action: "card.moved",
      meta: {
        cardTitle: result.card.title,
        fromListTitle: titleById.get(fromListId) || "Unknown",
        toListTitle: titleById.get(toListId) || "Unknown",
      },
    });
  }

  res.status(200).json({
    success: true,
    data: result,
    error: null,
  });
}

export async function deleteCardHandler(req, res) {
  const cardId = String(req.card._id);
  const cardTitle = req.card.title;
  await deleteCard(req.card._id);
  emitBoardEvent(req, req.board._id, "card:deleted", { cardId });
  await logBoardActivity(req, {
    boardId: req.board._id,
    cardId,
    action: "card.deleted",
    meta: { cardTitle },
  });

  res.status(200).json({
    success: true,
    data: { message: "Card deleted successfully" },
    error: null,
  });
}