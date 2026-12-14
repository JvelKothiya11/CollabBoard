import {
  createBoard,
  createList,
  deleteBoard,
  getBoardWithLists,
  listWorkspaceBoards,
  updateBoard,
  updateList,
} from "../services/board.service.js";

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

  res.status(200).json({
    success: true,
    data: { board },
    error: null,
  });
}

export async function deleteBoardHandler(req, res) {
  await deleteBoard(req.board._id);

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

  res.status(201).json({
    success: true,
    data: { list },
    error: null,
  });
}

export async function updateListHandler(req, res) {
  const list = await updateList(req.list, req.body);

  res.status(200).json({
    success: true,
    data: { list },
    error: null,
  });
}