import { Comment } from "../models/Comment.js";
import { logBoardActivity } from "../services/activity.service.js";
import {
  createNotificationsForUsers,
  extractMentionedUserIds,
} from "../services/notification.service.js";
import {
  createComment,
  deleteComment,
  listCardComments,
  updateComment,
} from "../services/comment.service.js";
import { emitBoardEvent } from "../sockets/emitter.js";

export async function listCommentsHandler(req, res) {
  const comments = await listCardComments(req.card._id);

  res.status(200).json({
    success: true,
    data: { comments },
    error: null,
  });
}

export async function createCommentHandler(req, res) {
  const comment = await createComment({
    card: req.card,
    authorId: req.user.id,
    text: req.body.text,
    parentId: req.body.parentId || null,
  });

  emitBoardEvent(req, req.board._id, "comment:added", {
    cardId: String(req.card._id),
    comment,
  });

  const preview =
    comment.text.length > 80
      ? `${comment.text.slice(0, 77)}...`
      : comment.text;

  await logBoardActivity(req, {
    boardId: req.board._id,
    cardId: req.card._id,
    action: "comment.added",
    meta: {
      cardTitle: req.card.title,
      preview,
      isReply: Boolean(comment.parentId),
    },
  });

  const mentionedIds = (
    await extractMentionedUserIds({
      text: comment.text,
      workspaceId: req.board.workspaceId,
    })
  ).filter((id) => id !== String(req.user.id));

  if (mentionedIds.length > 0) {
    await createNotificationsForUsers(req, {
      recipientIds: mentionedIds,
      actorId: req.user.id,
      workspaceId: req.board.workspaceId,
      boardId: req.board._id,
      cardId: req.card._id,
      commentId: comment.id,
      type: "mention",
      meta: {
        cardTitle: req.card.title,
        boardTitle: req.board.title,
        preview,
      },
    });
  }

  if (comment.parentId) {
    const parent = await Comment.findById(comment.parentId).select("authorId");
    const parentAuthorId = parent ? String(parent.authorId) : null;
    if (
      parentAuthorId &&
      parentAuthorId !== String(req.user.id) &&
      !mentionedIds.includes(parentAuthorId)
    ) {
      await createNotificationsForUsers(req, {
        recipientIds: [parentAuthorId],
        actorId: req.user.id,
        workspaceId: req.board.workspaceId,
        boardId: req.board._id,
        cardId: req.card._id,
        commentId: comment.id,
        type: "reply",
        meta: {
          cardTitle: req.card.title,
          boardTitle: req.board.title,
          preview,
        },
      });
    }
  }

  res.status(201).json({
    success: true,
    data: { comment },
    error: null,
  });
}

export async function updateCommentHandler(req, res) {
  const comment = await updateComment({
    comment: req.comment,
    actorId: req.user.id,
    text: req.body.text,
  });

  emitBoardEvent(req, req.board._id, "comment:updated", {
    cardId: String(req.comment.cardId),
    comment,
  });

  res.status(200).json({
    success: true,
    data: { comment },
    error: null,
  });
}

export async function deleteCommentHandler(req, res) {
  const commentId = String(req.comment._id);
  const cardId = String(req.comment.cardId);

  await deleteComment({
    comment: req.comment,
    actorId: req.user.id,
    role: req.workspaceMember.role,
  });

  emitBoardEvent(req, req.board._id, "comment:deleted", {
    cardId,
    commentId,
  });

  res.status(200).json({
    success: true,
    data: { message: "Comment deleted successfully" },
    error: null,
  });
}