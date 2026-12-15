import { apiClient } from "./client";

export async function listWorkspaceBoardsRequest(workspaceId, archived = false) {
  const res = await apiClient.get(`/workspaces/${workspaceId}/boards`, {
    params: archived ? { archived: true } : undefined,
  });
  return res.data.data.boards;
}

export async function createBoardRequest({
  workspaceId,
  title,
  color,
  template,
}) {
  const res = await apiClient.post(`/workspaces/${workspaceId}/boards`, {
    title,
    color,
    template,
  });
  return res.data.data.board;
}

export async function getBoardDetailsRequest(boardId) {
  const res = await apiClient.get(`/boards/${boardId}`);
  return res.data.data;
}

export async function updateBoardRequest({ boardId, ...payload }) {
  const res = await apiClient.patch(`/boards/${boardId}`, payload);
  return res.data.data.board;
}

export async function deleteBoardRequest(boardId) {
  const res = await apiClient.delete(`/boards/${boardId}`);
  return res.data.data;
}

export async function createBoardLabelRequest({ boardId, name, color }) {
  const res = await apiClient.post(`/boards/${boardId}/labels`, { name, color });
  return res.data.data;
}

export async function updateBoardLabelRequest({ boardId, labelId, ...payload }) {
  const res = await apiClient.patch(`/boards/${boardId}/labels/${labelId}`, payload);
  return res.data.data;
}

export async function deleteBoardLabelRequest({ boardId, labelId }) {
  const res = await apiClient.delete(`/boards/${boardId}/labels/${labelId}`);
  return res.data.data;
}

export async function createListRequest({ boardId, title }) {
  const res = await apiClient.post(`/boards/${boardId}/lists`, { title });
  return res.data.data.list;
}

export async function updateListRequest({ listId, ...payload }) {
  const res = await apiClient.patch(`/lists/${listId}`, payload);
  return res.data.data.list;
}

export async function createCardRequest({ listId, title, description }) {
  const res = await apiClient.post(`/lists/${listId}/cards`, {
    title,
    description,
  });
  return res.data.data.card;
}

export async function updateCardRequest({ cardId, ...payload }) {
  const res = await apiClient.patch(`/cards/${cardId}`, payload);
  return res.data.data.card;
}

export async function moveCardRequest({ cardId, ...payload }) {
  const res = await apiClient.patch(`/cards/${cardId}/move`, payload);
  return res.data.data;
}

export async function deleteCardRequest(cardId) {
  const res = await apiClient.delete(`/cards/${cardId}`);
  return res.data.data;
}

export async function listCardCommentsRequest(cardId) {
  const res = await apiClient.get(`/cards/${cardId}/comments`);
  return res.data.data.comments;
}

export async function createCommentRequest({ cardId, text, parentId = null }) {
  const res = await apiClient.post(`/cards/${cardId}/comments`, {
    text,
    ...(parentId ? { parentId } : {}),
  });
  return res.data.data.comment;
}

export async function updateCommentRequest({ commentId, text }) {
  const res = await apiClient.patch(`/comments/${commentId}`, { text });
  return res.data.data.comment;
}

export async function deleteCommentRequest(commentId) {
  const res = await apiClient.delete(`/comments/${commentId}`);
  return res.data.data;
}

export async function listBoardActivityRequest({
  boardId,
  limit = 30,
  before = null,
}) {
  const res = await apiClient.get(`/boards/${boardId}/activity`, {
    params: {
      limit,
      ...(before ? { before } : {}),
    },
  });
  return res.data.data;
}

export async function searchBoardCardsRequest({ boardId, q, limit = 20 }) {
  const res = await apiClient.get(`/boards/${boardId}/search`, {
    params: { q, limit },
  });
  return res.data.data.cards;
}

export async function searchWorkspaceCardsRequest({ workspaceId, q, limit = 20 }) {
  const res = await apiClient.get(`/workspaces/${workspaceId}/search`, {
    params: { q, limit },
  });
  return res.data.data.cards;
}

export async function getWorkspaceUpNextRequest(workspaceId) {
  const res = await apiClient.get(`/workspaces/${workspaceId}/up-next`);
  return res.data.data.cards;
}