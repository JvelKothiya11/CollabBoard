import { BOARD_TEMPLATES } from "../constants/boards.js";
import { formatCard } from "./card.service.js";
import { Activity } from "../models/Activity.js";
import { Board } from "../models/Board.js";
import { Card } from "../models/Card.js";
import { Comment } from "../models/Comment.js";
import { List } from "../models/List.js";
import {
  POSITION_STEP,
  needsRebalance,
  rebalanceOrderedDocs,
} from "../utils/positioning.js";

function formatBoard(board) {
  return {
    id: board._id,
    workspaceId: board.workspaceId,
    title: board.title,
    color: board.color,
    archived: board.archived,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
  };
}

function formatList(list) {
  return {
    id: list._id,
    boardId: list.boardId,
    title: list.title,
    color: list.color || "default",
    position: list.position,
    limit: list.limit,
    archived: list.archived,
    createdAt: list.createdAt,
    updatedAt: list.updatedAt,
  };
}

export async function listWorkspaceBoards(workspaceId, { archived = false } = {}) {
  const boards = await Board.find({ workspaceId, archived }).sort({
    createdAt: -1,
  });
  return boards.map(formatBoard);
}

export async function createBoard({ workspaceId, title, color, template }) {
  const board = await Board.create({ workspaceId, title, color });

  const templateLists = BOARD_TEMPLATES[template] || [];
  if (templateLists.length > 0) {
    try {
      await List.insertMany(
        templateLists.map((listTitle, idx) => ({
          boardId: board._id,
          title: listTitle,
          position: (idx + 1) * POSITION_STEP,
        }))
      );
    } catch (err) {
      await Board.findByIdAndDelete(board._id);
      throw err;
    }
  }

  return formatBoard(board);
}

export async function getBoardWithLists(board, membership) {
  const [lists, cards, commentRows] = await Promise.all([
    List.find({ boardId: board._id, archived: false }).sort({
      position: 1,
      _id: 1,
    }),
    Card.find({ boardId: board._id, archived: false }).sort({
      position: 1,
      _id: 1,
    }),
    Comment.aggregate([
      { $match: { boardId: board._id } },
      { $group: { _id: "$cardId", count: { $sum: 1 } } },
    ]),
  ]);

  const commentCounts = new Map(
    commentRows.map((row) => [String(row._id), row.count])
  );

  return {
    board: formatBoard(board),
    role: membership.role,
    lists: lists.map(formatList),
    cards: cards.map((card) =>
      formatCard(card, commentCounts.get(String(card._id)) ?? 0)
    ),
  };
}

export async function updateBoard(board, updates) {
  if (updates.title !== undefined) board.title = updates.title;
  if (updates.color !== undefined) board.color = updates.color;
  if (updates.archived !== undefined) board.archived = updates.archived;
  await board.save();
  return formatBoard(board);
}

export async function deleteBoard(boardId) {
  await Promise.all([
    Activity.deleteMany({ boardId }),
    Comment.deleteMany({ boardId }),
    Card.deleteMany({ boardId }),
    List.deleteMany({ boardId }),
  ]);
  await Board.findByIdAndDelete(boardId);
}

export async function createList({ boardId, title }) {
  const lastList = await List.findOne({ boardId, archived: false })
    .sort({ position: -1 })
    .select("position");

  const position = lastList
    ? lastList.position + POSITION_STEP
    : POSITION_STEP;

  const list = await List.create({ boardId, title, position });
  return formatList(list);
}

export async function updateList(list, updates) {
  if (updates.title !== undefined) list.title = updates.title;
  if (updates.color !== undefined) list.color = updates.color;
  if (updates.limit !== undefined) list.limit = updates.limit;
  if (updates.archived !== undefined) list.archived = updates.archived;
  if (updates.position !== undefined) list.position = updates.position;

  await list.save();

  if (updates.position !== undefined) {
    const siblings = await List.find({ boardId: list.boardId, archived: false })
      .sort({ position: 1, _id: 1 })
      .select("position");

    if (needsRebalance(siblings.map((s) => s.position))) {
      await rebalanceOrderedDocs(List, {
        boardId: list.boardId,
        archived: false,
      });
      const refreshed = await List.findById(list._id);
      return formatList(refreshed);
    }
  }

  return formatList(list);
}