import {
  listBoardActivity,
  logBoardActivity,
} from "../services/activity.service.js";
import {
  createBoard,
  createBoardLabel,
  createList,
  deleteBoard,
  deleteBoardLabel,
  getBoardWithLists,
  listWorkspaceBoards,
  listWorkspaceUpNext,
  searchCards,
  updateBoard,
  updateBoardLabel,
  updateList,
} from "../services/board.service.js";
import { clearBoardRoom, emitBoardEvent } from "../sockets/emitter.js";

export async function listBoards(req, res) {
  const archived = req.query.archived === "true";
  const boards = await listWorkspaceBoards(req.workspace._id, { archived });

  res.status(200).json({
    success: true,
    data: { boards },
    error: null,
  });
}

export async function createBoardHandler(req, res) {
  const board = await createBoard({
    workspaceId: req.workspace._id,
    title: req.body.title,
    color: req.body.color,
    template: req.body.template,
  });

  await logBoardActivity(req, {
    boardId: board.id,
    action: "board.created",
    meta: { boardTitle: board.title },
  });

  res.status(201).json({
    success: true,
    data: { board },
    error: null,
  });
}

export async function getBoardHandler(req, res) {
  const data = await getBoardWithLists(req.board, req.workspaceMember);

  res.status(200).json({
    success: true,
    data,
    error: null,
  });
}

export async function updateBoardHandler(req, res) {
  const board = await updateBoard(req.board, req.body);
  emitBoardEvent(req, board.id, "board:updated", { board });

  await logBoardActivity(req, {
    boardId: board.id,
    action: "board.updated",
    meta: { boardTitle: board.title, archived: board.archived },
  });

  res.status(200).json({
    success: true,
    data: { board },
    error: null,
  });
}

export async function deleteBoardHandler(req, res) {
  await deleteBoard(req.board._id);
  await clearBoardRoom(req, req.board._id);

  res.status(200).json({
    success: true,
    data: { message: "Board deleted successfully" },
    error: null,
  });
}

export async function createListHandler(req, res) {
  const list = await createList({
    boardId: req.board._id,
    title: req.body.title,
  });
  emitBoardEvent(req, req.board._id, "list:created", { list });
  await logBoardActivity(req, {
    boardId: req.board._id,
    action: "list.created",
    meta: { listTitle: list.title },
  });

  res.status(201).json({
    success: true,
    data: { list },
    error: null,
  });
}

export async function updateListHandler(req, res) {
  const list = await updateList(req.list, req.body);
  emitBoardEvent(req, req.board._id, "list:updated", { list });
  await logBoardActivity(req, {
    boardId: req.board._id,
    action: "list.updated",
    meta: { listTitle: list.title, archived: list.archived },
  });

  res.status(200).json({
    success: true,
    data: { list },
    error: null,
  });
}

export async function listActivityHandler(req, res) {
  const limit = req.query.limit ? Number(req.query.limit) : 30;
  const before = req.query.before || null;
  const data = await listBoardActivity(req.board._id, { limit, before });

  res.status(200).json({
    success: true,
    data,
    error: null,
  });
}

export async function createBoardLabelHandler(req, res) {
  const { board, label } = await createBoardLabel({
    board: req.board,
    name: req.body.name,
    color: req.body.color,
  });
  emitBoardEvent(req, board.id, "board:updated", { board });

  res.status(201).json({
    success: true,
    data: { board, label },
    error: null,
  });
}

export async function updateBoardLabelHandler(req, res) {
  const { board, label } = await updateBoardLabel({
    board: req.board,
    labelId: req.params.labelId,
    name: req.body.name,
    color: req.body.color,
  });
  emitBoardEvent(req, board.id, "board:updated", { board, syncCards: true });

  res.status(200).json({
    success: true,
    data: { board, label },
    error: null,
  });
}

export async function deleteBoardLabelHandler(req, res) {
  const board = await deleteBoardLabel({
    board: req.board,
    labelId: req.params.labelId,
  });
  emitBoardEvent(req, board.id, "board:updated", { board, syncCards: true });

  res.status(200).json({
    success: true,
    data: { board },
    error: null,
  });
}

export async function searchBoardHandler(req, res) {
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  const cards = await searchCards({
    boardId: req.board._id,
    query: req.query.q || "",
    limit,
  });

  res.status(200).json({
    success: true,
    data: { cards },
    error: null,
  });
}

export async function searchWorkspaceHandler(req, res) {
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  const cards = await searchCards({
    workspaceId: req.workspace._id,
    query: req.query.q || "",
    limit,
  });

  res.status(200).json({
    success: true,
    data: { cards },
    error: null,
  });
}

export async function getUpNextHandler(req, res) {
  const cards = await listWorkspaceUpNext({
    workspaceId: req.workspace._id,
    userId: req.user.id,
  });

  res.status(200).json({
    success: true,
    data: { cards },
    error: null,
  });
}