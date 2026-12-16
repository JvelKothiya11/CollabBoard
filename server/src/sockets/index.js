import { createAdapter } from "@socket.io/redis-adapter";
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { verifyWorkspaceMembership } from "../middleware/rbac.js";
import { Board } from "../models/Board.js";
import { User } from "../models/User.js";
import { sanitizeUser } from "../services/auth.service.js";
import { verifyAccessToken } from "../utils/tokens.js";

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

export function initSocketServer(
  httpServer,
  app,
  { pubClient = null, subClient = null } = {}
) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  if (pubClient && subClient) {
    io.adapter(createAdapter(pubClient, subClient));
  }

  if (app) {
    app.set("io", io);
  }

  // roomName -> Map<socketId, { id, name, avatarUrl, role }>
  const roomPresence = new Map();

  function getRoomUsers(roomName) {
    const socketsMap = roomPresence.get(roomName);
    if (!socketsMap) return [];
    const byUserId = new Map();
    for (const member of socketsMap.values()) {
      if (!byUserId.has(member.id)) {
        byUserId.set(member.id, member);
      }
    }
    return [...byUserId.values()];
  }

  function broadcastPresence(roomName, boardId) {
    io.to(roomName).emit("presence:update", {
      boardId: String(boardId),
      users: getRoomUsers(roomName),
    });
  }

  function removeSocketFromRoom(socket, roomName) {
    const socketsMap = roomPresence.get(roomName);
    if (!socketsMap) return;
    socketsMap.delete(socket.id);
    if (socketsMap.size === 0) {
      roomPresence.delete(roomName);
    }
    const boardId = roomName.replace(/^board:/, "");
    broadcastPresence(roomName, boardId);
  }

  io.ejectUserFromBoards = async (userId, boardIds = []) => {
    if (!userId || boardIds.length === 0) return;
    const sockets = await io.in(`user:${userId}`).fetchSockets();
    for (const sock of sockets) {
      for (const boardId of boardIds) {
        const roomName = `board:${boardId}`;
        if (sock.rooms.has(roomName)) {
          await sock.leave(roomName);
          removeSocketFromRoom(sock, roomName);
          sock.emit("board:access-revoked", { boardId: String(boardId) });
        }
      }
    }
  };

  io.clearBoardRoom = async (boardId) => {
    const roomName = `board:${boardId}`;
    roomPresence.delete(roomName);
    io.to(roomName).emit("board:access-revoked", { boardId: String(boardId) });
    io.socketsLeave(roomName);
  };

  // Authenticate handshake via JWT
  io.use(async (socket, next) => {
    const rawAuth = socket.handshake.auth?.token;
    const rawHeader = socket.handshake.headers?.authorization;
    const token =
      rawAuth ||
      (rawHeader?.startsWith("Bearer ") ? rawHeader.slice(7).trim() : null);

    if (!token) {
      return next(new Error("UNAUTHORIZED"));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      const code =
        err?.name === "TokenExpiredError" ? "TOKEN_EXPIRED" : "UNAUTHORIZED";
      return next(new Error(code));
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      return next(new Error("UNAUTHORIZED"));
    }

    socket.data.user = sanitizeUser(user);
    next();
  });

  io.on("connection", async (socket) => {
    await socket.join(`user:${socket.data.user.id}`);

    // Guard against per-socket event flooding (max 60 events / 1s window)
    let eventWindowStart = Date.now();
    let eventCount = 0;
    socket.use((_packet, next) => {
      const now = Date.now();
      if (now - eventWindowStart >= 1000) {
        eventWindowStart = now;
        eventCount = 0;
      }
      eventCount += 1;
      if (eventCount > 60) {
        return next(new Error("RATE_LIMIT_EXCEEDED"));
      }
      next();
    });

    socket.on("board:join", async ({ boardId } = {}, callback) => {
      try {
        if (!boardId || !/^[0-9a-fA-F]{24}$/.test(String(boardId))) {
          callback?.({ ok: false, error: "Invalid board ID" });
          return;
        }

        const board = await Board.findById(boardId);
        if (!board) {
          callback?.({ ok: false, error: "Board not found" });
          return;
        }

        const { membership } = await verifyWorkspaceMembership(
          socket.data.user.id,
          board.workspaceId
        );

        const roomName = `board:${board._id}`;
        await socket.join(roomName);

        if (!roomPresence.has(roomName)) {
          roomPresence.set(roomName, new Map());
        }
        roomPresence.get(roomName).set(socket.id, {
          id: String(socket.data.user.id),
          name: socket.data.user.name,
          avatarUrl: socket.data.user.avatarUrl,
          role: membership.role,
        });

        broadcastPresence(roomName, board._id);
        callback?.({ ok: true, users: getRoomUsers(roomName) });
      } catch (err) {
        callback?.({ ok: false, error: err.message || "Access denied" });
      }
    });

    socket.on("board:leave", async ({ boardId } = {}) => {
      if (!boardId) return;
      const roomName = `board:${boardId}`;
      await socket.leave(roomName);
      removeSocketFromRoom(socket, roomName);
    });

    socket.on("cursor:move", ({ boardId, x, y } = {}) => {
      if (
        !boardId ||
        !OBJECT_ID_RE.test(String(boardId)) ||
        typeof x !== "number" ||
        typeof y !== "number" ||
        !Number.isFinite(x) ||
        !Number.isFinite(y)
      ) {
        return;
      }
      const roomName = `board:${boardId}`;
      if (!socket.rooms.has(roomName)) return;

      socket.to(roomName).emit("cursor:update", {
        boardId: String(boardId),
        userId: String(socket.data.user.id),
        name: socket.data.user.name,
        x: Math.max(0, Math.min(100_000, Math.round(x))),
        y: Math.max(0, Math.min(100_000, Math.round(y))),
      });
    });

    socket.on("card:editing", ({ boardId, cardId, isEditing } = {}) => {
      if (
        !boardId ||
        !cardId ||
        !OBJECT_ID_RE.test(String(boardId)) ||
        !OBJECT_ID_RE.test(String(cardId))
      ) {
        return;
      }
      const roomName = `board:${boardId}`;
      if (!socket.rooms.has(roomName)) return;

      socket.to(roomName).emit("card:editing", {
        boardId: String(boardId),
        cardId: String(cardId),
        userId: String(socket.data.user.id),
        name: socket.data.user.name,
        isEditing: Boolean(isEditing),
      });
    });

    function handleTyping(eventName, { boardId, cardId } = {}) {
      if (
        !boardId ||
        !cardId ||
        !OBJECT_ID_RE.test(String(boardId)) ||
        !OBJECT_ID_RE.test(String(cardId))
      ) {
        return;
      }
      const roomName = `board:${boardId}`;
      if (!socket.rooms.has(roomName)) return;

      socket.to(roomName).emit(eventName, {
        boardId: String(boardId),
        cardId: String(cardId),
        userId: String(socket.data.user.id),
        name: socket.data.user.name,
      });
    }

    socket.on("typing:start", (payload) => handleTyping("typing:start", payload));
    socket.on("typing:stop", (payload) => handleTyping("typing:stop", payload));

    socket.on("disconnecting", () => {
      for (const roomName of socket.rooms) {
        if (roomName.startsWith("board:")) {
          removeSocketFromRoom(socket, roomName);
        }
      }
    });
  });

  return io;
}