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

  res.status(201).json({
    success: true,
    data: { card },
    error: null,
  });
}

export async function updateCardHandler(req, res) {
  const card = await updateCard({
    card: req.card,
    workspaceId: req.board.workspaceId,
    updates: req.body,
  });
  emitBoardEvent(req, req.board._id, "card:updated", { card });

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

  res.status(200).json({
    success: true,
    data: result,
    error: null,
  });
}

export async function deleteCardHandler(req, res) {
  const cardId = String(req.card._id);
  await deleteCard(req.card._id);
  emitBoardEvent(req, req.board._id, "card:deleted", { cardId });

  res.status(200).json({
    success: true,
    data: { message: "Card deleted successfully" },
    error: null,
  });
}