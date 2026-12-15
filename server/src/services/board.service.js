import { BOARD_TEMPLATES, DEFAULT_BOARD_LABELS } from "../constants/boards.js";
import { formatCard } from "./card.service.js";
import { Activity } from "../models/Activity.js";
import { Board } from "../models/Board.js";
import { Card } from "../models/Card.js";
import { Comment } from "../models/Comment.js";
import { List } from "../models/List.js";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import {
  POSITION_STEP,
  needsRebalance,
  rebalanceOrderedDocs,
} from "../utils/positioning.js";

function formatBoardLabel(label) {
  return {
    id: label._id,
    name: label.name,
    color: label.color,
  };
}

function formatBoard(board) {
  return {
    id: board._id,
    workspaceId: board.workspaceId,
    title: board.title,
    color: board.color,
    labels: (board.labels || []).map(formatBoardLabel),
    archived: board.archived,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
  };
}

async function ensureBoardLabels(board) {
  if (!Array.isArray(board.labels)) {
    board.labels = DEFAULT_BOARD_LABELS.map((l) => ({ ...l }));
    await board.save();
  }
  return board;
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

const DONE_LIST_PATTERN = /^(done|verified|published|completed?)$/i;

export async function listWorkspaceBoards(workspaceId, { archived = false } = {}) {
  const boards = await Board.find({ workspaceId, archived }).sort({
    createdAt: -1,
  });

  if (archived || boards.length === 0) {
    return boards.map(formatBoard);
  }

  const boardIds = boards.map((b) => b._id);

  const [lists, cardCountRows, latestActivities] = await Promise.all([
    List.find({ boardId: { $in: boardIds }, archived: false })
      .sort({ position: 1, _id: 1 })
      .select("boardId title"),
    Card.aggregate([
      { $match: { boardId: { $in: boardIds }, archived: false } },
      { $group: { _id: "$listId", count: { $sum: 1 } } },
    ]),
    Activity.aggregate([
      { $match: { boardId: { $in: boardIds } } },
      { $sort: { _id: -1 } },
      {
        $group: {
          _id: "$boardId",
          action: { $first: "$action" },
          actorId: { $first: "$actorId" },
          createdAt: { $first: "$createdAt" },
        },
      },
    ]),
  ]);

  const cardCountByList = new Map(
    cardCountRows.map((row) => [String(row._id), row.count])
  );

  const actorIds = [
    ...new Set(
      latestActivities.map((a) => String(a.actorId)).filter(Boolean)
    ),
  ];
  const actors =
    actorIds.length > 0
      ? await User.find({ _id: { $in: actorIds } }).select("name")
      : [];
  const actorNameById = new Map(actors.map((u) => [String(u._id), u.name]));

  const latestByBoard = new Map(
    latestActivities.map((a) => [
      String(a._id),
      {
        action: a.action,
        actorName: actorNameById.get(String(a.actorId)) || "Someone",
        createdAt: a.createdAt,
      },
    ])
  );

  const listsByBoard = new Map();
  for (const list of lists) {
    const key = String(list.boardId);
    if (!listsByBoard.has(key)) listsByBoard.set(key, []);
    listsByBoard.get(key).push(list);
  }

  return boards.map((board) => {
    const boardLists = listsByBoard.get(String(board._id)) || [];
    let cardCount = 0;
    let doneCount = 0;

    const segments = boardLists.map((list) => {
      const count = cardCountByList.get(String(list._id)) || 0;
      const isDone = DONE_LIST_PATTERN.test(list.title.trim());
      cardCount += count;
      if (isDone) doneCount += count;
      return {
        id: list._id,
        title: list.title,
        count,
        isDone,
      };
    });

    return {
      ...formatBoard(board),
      cardCount,
      doneCount,
      segments,
      lastActivity: latestByBoard.get(String(board._id)) || null,
    };
  });
}

export async function listWorkspaceUpNext({ workspaceId, userId, limit = 15 }) {
  const boards = await Board.find({ workspaceId, archived: false }).select(
    "title"
  );
  if (boards.length === 0) return [];

  const boardTitleById = new Map(boards.map((b) => [String(b._id), b.title]));
  const lists = await List.find({
    boardId: { $in: boards.map((b) => b._id) },
    archived: false,
  }).select("boardId title");

  const activeLists = lists.filter(
    (l) => !DONE_LIST_PATTERN.test(l.title.trim())
  );
  if (activeLists.length === 0) return [];

  const listTitleById = new Map(
    activeLists.map((l) => [String(l._id), l.title])
  );

  const cards = await Card.find({
    listId: { $in: activeLists.map((l) => l._id) },
    archived: false,
    assignees: userId,
  }).select("boardId listId title dueDate labels updatedAt");

  cards.sort((a, b) => {
    if (a.dueDate && b.dueDate) {
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    }
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  return cards.slice(0, limit).map((c) => ({
    id: c._id,
    boardId: c.boardId,
    boardTitle: boardTitleById.get(String(c.boardId)) || "",
    listId: c.listId,
    listTitle: listTitleById.get(String(c.listId)) || "",
    title: c.title,
    dueDate: c.dueDate,
    labels: c.labels || [],
  }));
}

export async function createBoard({ workspaceId, title, color, template }) {
  const board = await Board.create({
    workspaceId,
    title,
    color,
    labels: DEFAULT_BOARD_LABELS.map((l) => ({ ...l })),
  });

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
  await ensureBoardLabels(board);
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
    Notification.deleteMany({ boardId }),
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

export async function createBoardLabel({ board, name, color }) {
  await ensureBoardLabels(board);
  const exists = board.labels.some(
    (l) => l.name.toLowerCase() === name.toLowerCase()
  );
  if (exists) {
    throw new AppError("A label with this name already exists on the board", 409);
  }

  board.labels.push({ name, color });
  await board.save();
  const created = board.labels[board.labels.length - 1];
  return { board: formatBoard(board), label: formatBoardLabel(created) };
}

export async function updateBoardLabel({ board, labelId, name, color }) {
  await ensureBoardLabels(board);
  const label = board.labels.id(labelId);
  if (!label) {
    throw new AppError("Label not found", 404);
  }

  if (
    name !== undefined &&
    board.labels.some(
      (l) =>
        String(l._id) !== String(labelId) &&
        l.name.toLowerCase() === name.toLowerCase()
    )
  ) {
    throw new AppError("A label with this name already exists on the board", 409);
  }

  const oldName = label.name;
  const oldColor = label.color;

  if (name !== undefined) label.name = name;
  if (color !== undefined) label.color = color;

  await board.save();

  if (oldName !== label.name || oldColor !== label.color) {
    await Card.updateMany(
      { boardId: board._id },
      {
        $set: {
          "labels.$[elem].name": label.name,
          "labels.$[elem].color": label.color,
        },
      },
      {
        arrayFilters: [{ "elem.name": oldName, "elem.color": oldColor }],
      }
    );
  }

  return { board: formatBoard(board), label: formatBoardLabel(label) };
}

export async function deleteBoardLabel({ board, labelId }) {
  await ensureBoardLabels(board);
  const label = board.labels.id(labelId);
  if (!label) {
    throw new AppError("Label not found", 404);
  }

  const { name, color } = label;
  board.labels.pull(labelId);
  await board.save();

  await Card.updateMany(
    { boardId: board._id },
    { $pull: { labels: { name, color } } }
  );

  return formatBoard(board);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseSearchTokens(rawQuery = "") {
  const parts = String(rawQuery).trim().split(/\s+/).filter(Boolean);
  const labelTerms = [];
  const textTerms = [];
  let dueFilter = null;

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (part.startsWith("#") && part.length > 1) {
      labelTerms.push(part.slice(1));
    } else if (lower === "due:overdue" || lower === "due:week") {
      dueFilter = lower.slice(4);
    } else if (!part.startsWith("@")) {
      textTerms.push(part);
    }
  }

  return { labelTerms, textTerms, dueFilter };
}

export async function searchCards({
  boardId = null,
  workspaceId = null,
  query = "",
  limit = 20,
}) {
  const trimmed = String(query || "").trim();
  if (!trimmed) return [];

  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const { labelTerms, textTerms, dueFilter } = parseSearchTokens(trimmed);

  let boardMap = new Map();
  let listFilter;

  if (boardId) {
    const board = await Board.findOne({ _id: boardId, archived: false }).select("title");
    if (!board) return [];
    boardMap.set(String(board._id), board.title);
    listFilter = { boardId: board._id, archived: false };
  } else if (workspaceId) {
    const boards = await Board.find({ workspaceId, archived: false }).select("title");
    if (boards.length === 0) return [];
    boardMap = new Map(boards.map((b) => [String(b._id), b.title]));
    listFilter = { boardId: { $in: boards.map((b) => b._id) }, archived: false };
  } else {
    return [];
  }

  const lists = await List.find(listFilter).select("title boardId");
  if (lists.length === 0) return [];

  const listMap = new Map(
    lists.map((l) => [String(l._id), { title: l.title, boardId: String(l.boardId) }])
  );

  const conditions = [
    { listId: { $in: lists.map((l) => l._id) } },
    { archived: false },
  ];

  for (const term of labelTerms) {
    const regex = new RegExp(escapeRegex(term), "i");
    conditions.push({ "labels.name": regex });
  }

  if (dueFilter === "overdue") {
    conditions.push({ dueDate: { $ne: null, $lt: new Date() } });
  } else if (dueFilter === "week") {
    const now = new Date();
    const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    conditions.push({ dueDate: { $gte: now, $lte: weekAhead } });
  }

  if (textTerms.length > 0) {
    const phraseRegex = new RegExp(escapeRegex(textTerms.join(" ")), "i");
    conditions.push({
      $or: [
        { title: phraseRegex },
        { description: phraseRegex },
        { "labels.name": phraseRegex },
      ],
    });
  }

  const cards = await Card.find({ $and: conditions })
    .sort({ updatedAt: -1 })
    .limit(safeLimit);

  return cards.map((card) => {
    const listInfo = listMap.get(String(card.listId));
    return {
      ...formatCard(card),
      listTitle: listInfo?.title || "",
      boardTitle: listInfo ? boardMap.get(listInfo.boardId) || "" : "",
    };
  });
}