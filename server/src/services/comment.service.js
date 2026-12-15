import { ROLES } from "../constants/roles.js";
import { Comment } from "../models/Comment.js";
import { AppError } from "../utils/AppError.js";

export function formatComment(comment) {
  const author = comment.authorId;
  const isPopulated = author && typeof author === "object" && "name" in author;

  return {
    id: comment._id,
    cardId: comment.cardId,
    boardId: comment.boardId,
    authorId: isPopulated ? author._id : author,
    parentId: comment.parentId || null,
    author: isPopulated
      ? {
          id: author._id,
          name: author.name,
          avatarUrl: author.avatarUrl || "",
        }
      : null,
    text: comment.text,
    editedAt: comment.editedAt,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

export async function listCardComments(cardId) {
  const comments = await Comment.find({ cardId })
    .sort({ createdAt: 1, _id: 1 })
    .populate("authorId", "name avatarUrl");

  return comments.map(formatComment);
}

export async function createComment({ card, authorId, text, parentId = null }) {
  let resolvedParentId = null;

  if (parentId) {
    const parentComment = await Comment.findOne({
      _id: parentId,
      cardId: card._id,
    });
    if (!parentComment) {
      throw new AppError("Parent comment not found on this card", 404);
    }
    // Keep threads 1-level deep (like YouTube): replying to a reply attaches to its root parent
    resolvedParentId = parentComment.parentId || parentComment._id;
  }

  const comment = await Comment.create({
    cardId: card._id,
    boardId: card.boardId,
    authorId,
    parentId: resolvedParentId,
    text,
  });

  await comment.populate("authorId", "name avatarUrl");
  return formatComment(comment);
}

export async function updateComment({ comment, actorId, text }) {
  if (String(comment.authorId) !== String(actorId)) {
    throw new AppError("You can only edit your own comments", 403);
  }

  comment.text = text;
  comment.editedAt = new Date();
  await comment.save();
  await comment.populate("authorId", "name avatarUrl");

  return formatComment(comment);
}

export async function deleteComment({ comment, actorId, role }) {
  const isAuthor = String(comment.authorId) === String(actorId);
  if (!isAuthor && role !== ROLES.OWNER) {
    throw new AppError("You can only delete your own comments", 403);
  }

  await Comment.deleteMany({
    $or: [{ _id: comment._id }, { parentId: comment._id }],
  });
}