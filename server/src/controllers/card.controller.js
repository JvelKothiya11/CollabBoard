import {
  createCard,
  deleteCard,
  moveCard,
  updateCard,
} from "../services/card.service.js";

export async function createCardHandler(req, res) {
  const card = await createCard({
    list: req.list,
    title: req.body.title,
    description: req.body.description,
  });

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

  res.status(200).json({
    success: true,
    data: { card },
    error: null,
  });
}

export async function moveCardHandler(req, res) {
  const result = await moveCard({
    card: req.card,
    listId: req.body.listId,
    position: req.body.position,
    expectedUpdatedAt: req.body.expectedUpdatedAt,
  });

  res.status(200).json({
    success: true,
    data: result,
    error: null,
  });
}

export async function deleteCardHandler(req, res) {
  await deleteCard(req.card._id);

  res.status(200).json({
    success: true,
    data: { message: "Card deleted successfully" },
    error: null,
  });
}