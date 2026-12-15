import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  Pencil,
  SendHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { getApiErrorMessage } from "../../api/auth.api";
import {
  createCommentRequest,
  deleteCommentRequest,
  listCardCommentsRequest,
  updateCommentRequest,
} from "../../api/boards.api";
import { useAuthStore } from "../../store/authStore";
import { useToastStore } from "../../store/toastStore";
import { formatRelativeTime } from "../../utils/time";

const AVATAR_TONES = [
  "bg-label-design-bg text-label-design",
  "bg-label-backend-bg text-label-backend",
  "bg-label-bug-bg text-label-bug",
  "bg-label-research-bg text-label-research",
  "bg-label-infra-bg text-label-infra",
];

function getMentionToken(value, cursorPos) {
  const beforeCursor = value.slice(0, cursorPos ?? value.length);
  const match = beforeCursor.match(/(?:^|\s)@([^\s@]*)$/);
  if (!match) return null;
  const query = match[1];
  const startIndex = beforeCursor.length - query.length - 1;
  return { query, startIndex, endIndex: cursorPos ?? value.length };
}

function renderCommentText(text, members) {
  const names = (members || [])
    .map((m) => m.name?.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (names.length === 0) return text;

  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(@(?:${escaped.join("|")}))(?![A-Za-z0-9_])`, "gi");
  const parts = text.split(pattern);

  return parts.map((part, idx) =>
    part.startsWith("@") && idx % 2 === 1 ? (
      <span key={idx} className="font-medium text-acc">
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

function CommentRow({
  comment,
  members,
  currentUserId,
  canEdit,
  isOwner,
  isReply = false,
  isHighlighted = false,
  onReply,
  onSaveEdit,
  onDelete,
  isSavingEdit,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.text);
  const authorId = String(comment.author?.id || comment.authorId);
  const isAuthor = Boolean(currentUserId && authorId === String(currentUserId));
  const canDelete = canEdit && (isAuthor || isOwner);
  const toneIndex =
    authorId.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
    AVATAR_TONES.length;

  async function handleSubmitEdit(e) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || trimmed === comment.text) {
      setEditing(false);
      setDraft(comment.text);
      return;
    }
    await onSaveEdit({ commentId: comment.id, text: trimmed });
    setEditing(false);
  }

  return (
    <div
      data-comment-id={comment.id}
      className={`group flex items-start gap-2.5 rounded-card transition-colors duration-300 ${
        isHighlighted ? "bg-acc-soft/65 ring-2 ring-acc p-1.5 -m-1.5" : ""
      }`}
    >
      <div
        className={`shrink-0 rounded-full flex items-center justify-center font-semibold ${
          isReply ? "w-6 h-6 text-[10.5px]" : "w-7 h-7 text-[11.5px]"
        } ${AVATAR_TONES[toneIndex]}`}
      >
        {(comment.author?.name?.[0] || "?").toUpperCase()}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-[12.5px] font-semibold text-ink truncate">
              {comment.author?.name || "Member"}
            </span>
            <span className="font-mono text-[10.5px] text-muted shrink-0">
              {formatRelativeTime(comment.createdAt)}
            </span>
            {comment.editedAt && (
              <span className="text-[10.5px] text-muted/80">(edited)</span>
            )}
          </div>

          {(isAuthor || canDelete) && !editing && (
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
              {isAuthor && canEdit && (
                <button
                  type="button"
                  aria-label="Edit comment"
                  onClick={() => {
                    setDraft(comment.text);
                    setEditing(true);
                  }}
                  className="p-1 rounded-ctl text-muted hover:text-ink hover:bg-col cursor-pointer"
                >
                  <Pencil size={12} />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  aria-label="Delete comment"
                  onClick={() => onDelete(comment.id)}
                  className="p-1 rounded-ctl text-muted hover:text-dan hover:bg-dan-bg cursor-pointer"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          )}
        </div>

        {editing ? (
          <form onSubmit={handleSubmitEdit} className="mt-1.5 space-y-1.5">
            <textarea
              rows={2}
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  handleSubmitEdit(e);
                } else if (e.key === "Escape") {
                  e.stopPropagation();
                  setEditing(false);
                  setDraft(comment.text);
                }
              }}
              className="w-full rounded-ctl border border-acc bg-card px-2.5 py-1.5 text-[13px] text-ink focus:outline-none resize-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isSavingEdit || !draft.trim()}
                className="h-[26px] px-2.5 rounded-ctl bg-acc text-acc-on text-[11.5px] font-medium disabled:opacity-50 cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft(comment.text);
                }}
                className="h-[26px] px-2 text-[11.5px] text-muted hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <p className="mt-0.5 text-[13px] text-ink leading-[1.45] whitespace-pre-wrap break-words">
            {renderCommentText(comment.text, members)}
          </p>
        )}

        {canEdit && !editing && (
          <button
            type="button"
            onClick={() => onReply(comment)}
            className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-muted hover:text-ink cursor-pointer"
          >
            <CornerDownRight size={11} />
            Reply
          </button>
        )}
      </div>
    </div>
  );
}

export function CommentsPanel({
  cardId,
  boardId,
  members = [],
  canEdit,
  isOwner,
  typingUsers = [],
  highlightCommentId = null,
  onTyping,
}) {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const addToast = useToastStore((s) => s.addToast);

  const [text, setText] = useState("");
  const [replyTarget, setReplyTarget] = useState(null);
  const [expandedThreads, setExpandedThreads] = useState({});
  const [mentionState, setMentionState] = useState(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [activeHighlightId, setActiveHighlightId] = useState(null);

  const textareaRef = useRef(null);
  const typingStopTimerRef = useRef(null);
  const listWrapRef = useRef(null);

  useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
      }
      onTyping?.(cardId, false);
    };
  }, [cardId, onTyping]);

  const commentsQuery = useQuery({
    queryKey: ["comments", cardId],
    queryFn: () => listCardCommentsRequest(cardId),
    enabled: Boolean(cardId),
  });

  const comments = useMemo(() => commentsQuery.data || [], [commentsQuery.data]);

  useEffect(() => {
    if (!highlightCommentId || comments.length === 0) return;
    const exists = comments.some((c) => c.id === highlightCommentId);
    if (!exists) return;

    const startTimer = setTimeout(() => {
      setActiveHighlightId(highlightCommentId);
      const targetEl = listWrapRef.current?.querySelector(
        `[data-comment-id="${highlightCommentId}"]`
      );
      targetEl?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);

    const endTimer = setTimeout(() => {
      setActiveHighlightId(null);
    }, 2060);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(endTimer);
    };
  }, [highlightCommentId, comments]);

  const { topLevel, repliesByParent } = useMemo(() => {
    const roots = [];
    const repliesMap = new Map();

    for (const c of comments) {
      if (!c.parentId) {
        roots.push(c);
      } else {
        const key = String(c.parentId);
        if (!repliesMap.has(key)) repliesMap.set(key, []);
        repliesMap.get(key).push(c);
      }
    }
    return { topLevel: roots, repliesByParent: repliesMap };
  }, [comments]);

  const mentionMatches = useMemo(() => {
    if (!mentionState) return [];
    const q = mentionState.query.toLowerCase();
    return members
      .filter((m) => m.name?.toLowerCase().includes(q))
      .slice(0, 6);
  }, [mentionState, members]);

  const createMutation = useMutation({
    mutationFn: ({ body, parentId }) =>
      createCommentRequest({ cardId, text: body, parentId }),
    onSuccess: (created) => {
      queryClient.setQueryData(["comments", cardId], (prev) => {
        const list = Array.isArray(prev) ? prev : [];
        if (list.some((c) => c.id === created.id)) return list;
        return [...list, created];
      });
      queryClient.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          cards: prev.cards.map((c) =>
            c.id === cardId
              ? { ...c, commentCount: (c.commentCount || 0) + 1 }
              : c
          ),
        };
      });
      if (created.parentId) {
        setExpandedThreads((prev) => ({
          ...prev,
          [String(created.parentId)]: true,
        }));
      }
      setText("");
      setReplyTarget(null);
      setMentionState(null);
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
      }
      onTyping?.(cardId, false);
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err), tone: "danger" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ commentId, text: nextText }) =>
      updateCommentRequest({ commentId, text: nextText }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["comments", cardId], (prev) =>
        Array.isArray(prev)
          ? prev.map((c) => (c.id === updated.id ? updated : c))
          : prev
      );
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err), tone: "danger" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId) => deleteCommentRequest(commentId),
    onSuccess: (_res, commentId) => {
      let nextCount = null;
      queryClient.setQueryData(["comments", cardId], (prev) => {
        if (!Array.isArray(prev)) return prev;
        const filtered = prev.filter(
          (c) => c.id !== commentId && c.parentId !== commentId
        );
        nextCount = filtered.length;
        return filtered;
      });
      queryClient.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          cards: prev.cards.map((c) =>
            c.id === cardId
              ? {
                  ...c,
                  commentCount:
                    nextCount !== null
                      ? nextCount
                      : Math.max(0, (c.commentCount || 1) - 1),
                }
              : c
          ),
        };
      });
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err), tone: "danger" });
    },
  });

  function syncMentionDetection(nextValue, cursorPos) {
    const token = getMentionToken(nextValue, cursorPos);
    setMentionState(token);
    setMentionIndex(0);
  }

  function handleComposerChange(e) {
    const nextValue = e.target.value;
    setText(nextValue);
    syncMentionDetection(nextValue, e.target.selectionStart);

    if (nextValue.trim()) {
      onTyping?.(cardId, true);
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
      }
      typingStopTimerRef.current = setTimeout(() => {
        onTyping?.(cardId, false);
      }, 2400);
    } else {
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
      }
      onTyping?.(cardId, false);
    }
  }

  function insertMention(member) {
    if (!mentionState) return;
    const before = text.slice(0, mentionState.startIndex);
    const after = text.slice(mentionState.endIndex);
    const inserted = `@${member.name} `;
    const nextValue = `${before}${inserted}${after}`;
    setText(nextValue);
    setMentionState(null);

    const nextCursor = before.length + inserted.length;
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  }

  function handleReplyClick(targetComment) {
    const rootId = targetComment.parentId
      ? String(targetComment.parentId)
      : String(targetComment.id);
    const authorName = targetComment.author?.name || "member";
    setReplyTarget({ parentId: rootId, replyToName: authorName });

    // Pre-fill @mention when replying to an existing reply so context stays clear
    if (targetComment.parentId && !text.trim()) {
      setText(`@${authorName} `);
    }
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  function handleSubmit(e) {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || createMutation.isPending) return;

    createMutation.mutate({
      body: trimmed,
      parentId: replyTarget?.parentId || null,
    });
  }

  function handleComposerKeyDown(e) {
    if (mentionMatches.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex((i) => (i + 1) % mentionMatches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex(
          (i) => (i - 1 + mentionMatches.length) % mentionMatches.length
        );
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(mentionMatches[mentionIndex] || mentionMatches[0]);
        return;
      }
      if (e.key === "Escape") {
        e.stopPropagation();
        setMentionState(null);
        return;
      }
    }

    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleSubmit();
    }
  }

  const typingText =
    typingUsers.length === 0
      ? ""
      : typingUsers.length === 1
        ? `${typingUsers[0].name.split(/\s+/)[0]} is typing`
        : `${typingUsers
            .slice(0, 2)
            .map((u) => u.name.split(/\s+/)[0])
            .join(" and ")} are typing`;

  return (
    <aside className="border-t lg:border-t-0 lg:border-l border-line bg-rail/60 flex flex-col lg:min-h-0 lg:max-h-[90vh]">
      <div className="px-5 pt-5 pb-3 border-b border-line/70 flex items-center justify-between">
        <h3 className="text-[13.5px] font-semibold text-ink">Comments</h3>
        <span className="font-mono text-[11.5px] text-muted">
          {comments.length}
        </span>
      </div>

      <div ref={listWrapRef} className="lg:flex-1 lg:overflow-y-auto px-5 py-4 space-y-4">
        {commentsQuery.isLoading ? (
          <div className="space-y-3">
            <div className="h-10 rounded-ctl bg-col/70 animate-pulse" />
            <div className="h-10 rounded-ctl bg-col/70 animate-pulse" />
          </div>
        ) : topLevel.length === 0 ? (
          <p className="text-[13px] text-muted leading-relaxed">
            No comments yet. Mention someone with <span className="font-mono">@</span>{" "}
            to bring them in.
          </p>
        ) : (
          topLevel.map((comment) => {
            const replies = repliesByParent.get(comment.id) || [];
            const hasHighlightedReply =
              Boolean(highlightCommentId) &&
              replies.some((r) => r.id === highlightCommentId);
            const isExpanded =
              expandedThreads[comment.id] ??
              (replies.length <= 2 || hasHighlightedReply);

            return (
              <div key={comment.id}>
                <CommentRow
                  comment={comment}
                  members={members}
                  currentUserId={currentUser?.id}
                  canEdit={canEdit}
                  isOwner={isOwner}
                  isHighlighted={activeHighlightId === comment.id}
                  onReply={handleReplyClick}
                  onSaveEdit={(payload) => updateMutation.mutateAsync(payload)}
                  onDelete={(id) => deleteMutation.mutate(id)}
                  isSavingEdit={updateMutation.isPending}
                />

                {replies.length > 0 && (
                  <div className="ml-3.5 mt-2.5 pl-3 border-l-2 border-line space-y-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedThreads((prev) => ({
                          ...prev,
                          [comment.id]: !isExpanded,
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-acc hover:underline cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown size={13} />
                      ) : (
                        <ChevronRight size={13} />
                      )}
                      {isExpanded
                        ? `Hide ${replies.length} ${
                            replies.length === 1 ? "reply" : "replies"
                          }`
                        : `View ${replies.length} ${
                            replies.length === 1 ? "reply" : "replies"
                          }`}
                    </button>

                    {isExpanded &&
                      replies.map((reply) => (
                        <CommentRow
                          key={reply.id}
                          comment={reply}
                          members={members}
                          currentUserId={currentUser?.id}
                          canEdit={canEdit}
                          isOwner={isOwner}
                          isReply
                          isHighlighted={activeHighlightId === reply.id}
                          onReply={handleReplyClick}
                          onSaveEdit={(payload) =>
                            updateMutation.mutateAsync(payload)
                          }
                          onDelete={(id) => deleteMutation.mutate(id)}
                          isSavingEdit={updateMutation.isPending}
                        />
                      ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Live typing + pinned composer */}
      <div className="px-4 py-3 border-t border-line/70 bg-card/50 space-y-2 relative">
        {typingText && (
          <div className="flex items-center gap-1.5 text-[11.5px] text-muted px-1">
            <span className="inline-flex items-center gap-0.5">
              <span className="w-1 h-1 rounded-full bg-acc animate-pulse" />
              <span className="w-1 h-1 rounded-full bg-acc animate-pulse [animation-delay:150ms]" />
              <span className="w-1 h-1 rounded-full bg-acc animate-pulse [animation-delay:300ms]" />
            </span>
            <span>{typingText}</span>
          </div>
        )}

        {canEdit ? (
          <form onSubmit={handleSubmit} className="space-y-2 relative">
            {mentionMatches.length > 0 && (
              <div className="absolute left-0 right-0 bottom-full mb-1.5 rounded-card border border-line bg-card p-1 shadow-lift z-30">
                {mentionMatches.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertMention(m);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-ctl text-left text-[12.5px] flex items-center justify-between cursor-pointer ${
                      idx === mentionIndex
                        ? "bg-acc-soft text-acc font-medium"
                        : "text-ink hover:bg-col"
                    }`}
                  >
                    <span className="truncate">{m.name}</span>
                    <span className="font-mono text-[10.5px] text-muted">
                      {m.role}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {replyTarget && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-ctl bg-acc-soft text-acc text-[11.5px]">
                <span className="truncate">
                  Replying to{" "}
                  <strong className="font-semibold">
                    {replyTarget.replyToName}
                  </strong>
                </span>
                <button
                  type="button"
                  aria-label="Cancel reply"
                  onClick={() => setReplyTarget(null)}
                  className="hover:opacity-75 cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            )}

            <textarea
              ref={textareaRef}
              rows={2}
              value={text}
              onChange={handleComposerChange}
              onKeyDown={handleComposerKeyDown}
              onBlur={() => {
                if (typingStopTimerRef.current) {
                  clearTimeout(typingStopTimerRef.current);
                }
                onTyping?.(cardId, false);
              }}
              placeholder={
                replyTarget
                  ? "Write a reply... (@ to mention)"
                  : "Write a comment... (@ to mention)"
              }
              aria-label="Comment input"
              className="w-full rounded-card border border-line bg-card px-3 py-2 text-[13px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none resize-none"
            />

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] text-muted">
                Ctrl+Enter to send
              </span>
              <button
                type="submit"
                disabled={!text.trim() || createMutation.isPending}
                className="h-[30px] px-3 rounded-ctl bg-acc text-acc-on text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-acc-hover disabled:opacity-50 cursor-pointer"
              >
                <SendHorizontal size={13} />
                {replyTarget ? "Reply" : "Send"}
              </button>
            </div>
          </form>
        ) : (
          <p className="text-[12px] text-muted px-1">
            Viewers can read comments but cannot post replies.
          </p>
        )}
      </div>
    </aside>
  );
}
