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