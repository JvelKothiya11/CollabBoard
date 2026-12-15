import { Board } from "../models/Board.js";
import { Card } from "../models/Card.js";
import { Comment } from "../models/Comment.js";
import { List } from "../models/List.js";
import { Workspace } from "../models/Workspace.js";
import { WorkspaceMember } from "../models/WorkspaceMember.js";
import { AppError } from "../utils/AppError.js";

export async function verifyWorkspaceMembership(
  userId,
  workspaceId,
  allowedRoles = []
) {
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) {
    throw new AppError("Workspace not found", 404);
  }

  const membership = await WorkspaceMember.findOne({
    workspaceId: workspace._id,
    userId,
  });
  if (!membership) {
    throw new AppError("You do not have access to this workspace", 403);
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(membership.role)) {
    throw new AppError("Insufficient permissions for this action", 403);
  }

  return { workspace, membership };
}

export function requireWorkspaceRole(...allowedRoles) {
  return async (req, _res, next) => {
    const { workspace, membership } = await verifyWorkspaceMembership(
      req.user.id,
      req.params.id,
      allowedRoles
    );

    req.workspace = workspace;
    req.workspaceMember = membership;
    next();
  };
}

export function requireBoardRole(...allowedRoles) {
  return async (req, _res, next) => {
    const board = await Board.findById(req.params.id);
    if (!board) {
      return next(new AppError("Board not found", 404));
    }

    const { workspace, membership } = await verifyWorkspaceMembership(
      req.user.id,
      board.workspaceId,
      allowedRoles
    );

    req.board = board;
    req.workspace = workspace;
    req.workspaceMember = membership;
    next();
  };
}

export function requireListRole(...allowedRoles) {
  return async (req, _res, next) => {
    const list = await List.findById(req.params.id);
    if (!list) {
      return next(new AppError("List not found", 404));
    }

    const board = await Board.findById(list.boardId);
    if (!board) {
      return next(new AppError("Board not found", 404));
    }

    const { workspace, membership } = await verifyWorkspaceMembership(
      req.user.id,
      board.workspaceId,
      allowedRoles
    );

    req.list = list;
    req.board = board;
    req.workspace = workspace;
    req.workspaceMember = membership;
    next();
  };
}

export function requireCardRole(...allowedRoles) {
  return async (req, _res, next) => {
    const card = await Card.findById(req.params.id);
    if (!card) {
      return next(new AppError("Card not found", 404));
    }

    const board = await Board.findById(card.boardId);
    if (!board) {
      return next(new AppError("Board not found", 404));
    }

    const { workspace, membership } = await verifyWorkspaceMembership(
      req.user.id,
      board.workspaceId,
      allowedRoles
    );

    req.card = card;
    req.board = board;
    req.workspace = workspace;
    req.workspaceMember = membership;
    next();
  };
}

export function requireCommentRole(...allowedRoles) {
  return async (req, _res, next) => {
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return next(new AppError("Comment not found", 404));
    }

    const board = await Board.findById(comment.boardId);
    if (!board) {
      return next(new AppError("Board not found", 404));
    }

    const { workspace, membership } = await verifyWorkspaceMembership(
      req.user.id,
      board.workspaceId,
      allowedRoles
    );

    req.comment = comment;
    req.board = board;
    req.workspace = workspace;
    req.workspaceMember = membership;
    next();
  };
}