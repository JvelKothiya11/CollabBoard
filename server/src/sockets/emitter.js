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