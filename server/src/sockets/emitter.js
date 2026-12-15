export function emitBoardEvent(req, boardId, event, payload) {
  const io = req.app?.get("io");
  if (!io || !boardId) return;

  io.to(`board:${boardId}`).emit(event, {
    ...payload,
    boardId: String(boardId),
    actorId: req.user?.id ? String(req.user.id) : null,
    senderSocketId: req.headers["x-socket-id"] || null,
  });
}

export function emitUserEvent(req, userId, event, payload) {
  const io = req.app?.get("io");
  if (!io || !userId) return;

  io.to(`user:${userId}`).emit(event, payload);
}

export async function ejectUserFromBoards(req, userId, boardIds = []) {
  const io = req.app?.get("io");
  if (io?.ejectUserFromBoards) {
    await io.ejectUserFromBoards(userId, boardIds);
  }
}

export async function clearBoardRoom(req, boardId) {
  const io = req.app?.get("io");
  if (io?.clearBoardRoom) {
    await io.clearBoardRoom(boardId);
  }
}