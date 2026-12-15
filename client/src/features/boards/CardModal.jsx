import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Ellipsis,
  Link2,
  Plus,
  TriangleAlert,
  X,
} from "lucide-react";
import { getApiErrorMessage } from "../../api/auth.api";
import {
  createBoardLabelRequest,
  deleteCardRequest,
  moveCardRequest,
  updateCardRequest,
} from "../../api/boards.api";
import {
  LABEL_COLOR_PALETTE,
  LABEL_STYLE_MAP,
  collectBoardLabels,
} from "../../constants/labelColors";
import { useToastStore } from "../../store/toastStore";
import { calculatePosition } from "../../utils/positioning";
import { CommentsPanel } from "./CommentsPanel";

const AVATAR_TONES = [
  "bg-label-design-bg text-label-design",
  "bg-label-backend-bg text-label-backend",
  "bg-label-bug-bg text-label-bug",
  "bg-label-research-bg text-label-research",
  "bg-label-infra-bg text-label-infra",
];

function formatModalDueDate(dueDate) {
  if (!dueDate) return "";
  const due = new Date(dueDate);
  const sameYear = due.getUTCFullYear() === new Date().getUTCFullYear();
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(due);
}

function getDueBadge(dueDate) {
  if (!dueDate) return null;
  const due = new Date(dueDate);
  const diffDays = Math.ceil((due.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { text: "Overdue", cls: "bg-dan-bg text-dan" };
  }
  if (diffDays === 0) {
    return { text: "Due today", cls: "bg-soon-bg text-soon" };
  }
  if (diffDays <= 3) {
    return {
      text: `in ${diffDays} day${diffDays === 1 ? "" : "s"}`,
      cls: "bg-soon-bg text-soon",
    };
  }
  return null;
}

function CardModalInner({
  card,
  boardId,
  boardLabels: boardLabelDefs = [],
  lists,
  cards,
  members,
  role,
  typingUsers = [],
  highlightCommentId = null,
  onTyping,
  onOpenLabels,
  onClose,
}) {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const canEdit = role !== "viewer";
  const isOwner = role === "owner";

  const [title, setTitle] = useState(card.title);
  const [editingTitle, setEditingTitle] = useState(false);
  const [description, setDescription] = useState(card.description || "");
  const [savedFlag, setSavedFlag] = useState(false);
  const [conflictCard, setConflictCard] = useState(null);

  const [openPopover, setOpenPopover] = useState(null);
  const [newCheckText, setNewCheckText] = useState("");
  const [labelQuery, setLabelQuery] = useState("");
  const [newLabelColor, setNewLabelColor] = useState("backend");

  const dateInputRef = useRef(null);

  const listPopoverRef = useRef(null);
  const actionsPopoverRef = useRef(null);
  const labelsPopoverRef = useRef(null);
  const assigneesPopoverRef = useRef(null);

  useEffect(() => {
    function onMouseDown(e) {
      if (!openPopover) return;
      const refMap = {
        list: listPopoverRef,
        actions: actionsPopoverRef,
        labels: labelsPopoverRef,
        assignees: assigneesPopoverRef,
      };
      const activeRef = refMap[openPopover];
      if (activeRef?.current && !activeRef.current.contains(e.target)) {
        setOpenPopover(null);
      }
    }

    function onKeyDown(e) {
      if (e.key !== "Escape") return;
      if (openPopover) {
        setOpenPopover(null);
      } else {
        onClose();
      }
    }

    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openPopover, onClose]);

  const currentList = lists.find((l) => l.id === card.listId);
  const dueBadge = getDueBadge(card.dueDate);
  const dateInputValue = card.dueDate
    ? new Date(card.dueDate).toISOString().slice(0, 10)
    : "";

  const totalCheck = card.checklist?.length || 0;
  const doneCheck = card.checklist?.filter((i) => i.done).length || 0;
  const progressPct =
    totalCheck > 0 ? Math.round((doneCheck / totalCheck) * 100) : 0;

  const updateMutation = useMutation({
    mutationFn: updateCardRequest,
    onSuccess: (updated) => {
      setConflictCard(null);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1500);

      queryClient.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        if (updated.archived) {
          return {
            ...prev,
            cards: prev.cards.filter((c) => c.id !== updated.id),
          };
        }
        return {
          ...prev,
          cards: prev.cards.map((c) => (c.id === updated.id ? updated : c)),
        };
      });

      if (updated.archived) {
        addToast({ message: `Archived "${updated.title}"` });
        onClose();
      }
    },
    onError: (err) => {
      const status = err?.response?.status;
      const serverCard = err?.response?.data?.error?.details?.serverCard;
      if (status === 409 && serverCard) {
        setConflictCard(serverCard);
        return;
      }
      addToast({ message: getApiErrorMessage(err, "Could not update card.") });
    },
  });

  const moveMutation = useMutation({
    mutationFn: moveCardRequest,
    onSuccess: async () => {
      setOpenPopover(null);
      await queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err, "Could not move card.") });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCardRequest(card.id),
    onSuccess: () => {
      queryClient.setQueryData(["board", boardId], (prev) =>
        prev
          ? { ...prev, cards: prev.cards.filter((c) => c.id !== card.id) }
          : prev
      );
      addToast({ message: `Deleted "${card.title}"` });
      onClose();
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err, "Could not delete card.") });
    },
  });

  function saveFields(payload, { bypassConflict = false } = {}) {
    if (!canEdit) return;
    updateMutation.mutate({
      cardId: card.id,
      ...payload,
      ...(!bypassConflict ? { expectedUpdatedAt: card.updatedAt } : {}),
    });
  }

  function handleMoveToList(targetListId) {
    if (!canEdit || targetListId === card.listId) {
      setOpenPopover(null);
      return;
    }
    const targetCards = cards.filter((c) => c.listId === targetListId);
    const lastCard = targetCards[targetCards.length - 1] || null;
    const position = calculatePosition(lastCard?.position ?? null, null);
    moveMutation.mutate({
      cardId: card.id,
      listId: targetListId,
      position,
      expectedUpdatedAt: card.updatedAt,
    });
  }

  function toggleLabel(preset) {
    const exists = (card.labels || []).some(
      (l) =>
        l.color === preset.color &&
        l.name.toLowerCase() === preset.name.toLowerCase()
    );
    const nextLabels = exists
      ? card.labels.filter(
          (l) =>
            !(
              l.color === preset.color &&
              l.name.toLowerCase() === preset.name.toLowerCase()
            )
        )
      : [...(card.labels || []), { name: preset.name, color: preset.color }];
    saveFields({ labels: nextLabels }, { bypassConflict: true });
  }

  async function handleCreateCustomLabel(e) {
    e?.preventDefault();
    const trimmed = labelQuery.trim();
    if (!trimmed) return;
    const existing = boardLabels.find(
      (l) => l.name.toLowerCase() === trimmed.toLowerCase()
    );
    const customLabel = existing
      ? { name: existing.name, color: existing.color }
      : { name: trimmed.slice(0, 60), color: newLabelColor };

    if (!existing) {
      try {
        await createBoardLabelRequest({
          boardId,
          name: customLabel.name,
          color: customLabel.color,
        });
        queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      } catch (err) {
        addToast({ message: getApiErrorMessage(err), tone: "danger" });
      }
    }

    const alreadyOnCard = (card.labels || []).some(
      (l) =>
        l.color === customLabel.color &&
        l.name.toLowerCase() === customLabel.name.toLowerCase()
    );
    if (!alreadyOnCard) {
      saveFields(
        { labels: [...(card.labels || []), customLabel] },
        { bypassConflict: true }
      );
    }
    setLabelQuery("");
  }

  const boardLabels = collectBoardLabels(cards, boardLabelDefs);
  const trimmedLabelQuery = labelQuery.trim();
  const filteredLabels = trimmedLabelQuery
    ? boardLabels.filter((l) =>
        l.name.toLowerCase().includes(trimmedLabelQuery.toLowerCase())
      )
    : boardLabels;
  const hasExactLabelMatch = boardLabels.some(
    (l) => l.name.toLowerCase() === trimmedLabelQuery.toLowerCase()
  );

  function toggleAssignee(userId) {
    const currentIds = (card.assignees || []).map(String);
    const exists = currentIds.includes(String(userId));
    const nextAssignees = exists
      ? currentIds.filter((id) => id !== String(userId))
      : [...currentIds, String(userId)];
    saveFields({ assignees: nextAssignees }, { bypassConflict: true });
  }

  function handleChecklistToggle(idx) {
    const nextChecklist = card.checklist.map((item, i) => ({
      text: item.text,
      done: i === idx ? !item.done : item.done,
    }));
    saveFields({ checklist: nextChecklist }, { bypassConflict: true });
  }

  function handleAddChecklistItem(e) {
    e.preventDefault();
    const trimmed = newCheckText.trim();
    if (!trimmed) return;
    const nextChecklist = [
      ...(card.checklist || []).map(({ text, done }) => ({ text, done })),
      { text: trimmed, done: false },
    ];
    setNewCheckText("");
    saveFields({ checklist: nextChecklist }, { bypassConflict: true });
  }

  function handleDeleteChecklistItem(idx) {
    const nextChecklist = card.checklist
      .filter((_, i) => i !== idx)
      .map(({ text, done }) => ({ text, done }));
    saveFields({ checklist: nextChecklist }, { bypassConflict: true });
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      addToast({ message: "Card link copied" });
    } catch {
      addToast({ message: "Copy failed" });
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={card.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[var(--overlay)]"
    >
      <div className="w-full max-w-[1040px] max-h-[90vh] rounded-modal border border-line bg-card shadow-lift overflow-y-auto lg:overflow-hidden flex flex-col lg:grid lg:grid-cols-[1fr_340px]">
        {/* Left column: card fields */}
        <div className="p-5 sm:p-7 lg:max-h-[90vh] lg:overflow-y-auto space-y-6">
          {/* Header row */}
          <div className="flex items-center justify-between gap-3">
            <div ref={listPopoverRef} className="relative">
              {canEdit ? (
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((prev) => (prev === "list" ? null : "list"))
                  }
                  className="h-[30px] px-2.5 rounded-ctl border border-line bg-canvas text-[13px] font-medium text-ink inline-flex items-center gap-1.5 hover:bg-col cursor-pointer"
                >
                  {currentList?.title || "List"}
                  <ChevronDown size={14} className="text-muted" />
                </button>
              ) : (
                <span className="h-[30px] px-2.5 rounded-ctl border border-line bg-col text-[13px] font-medium text-ink inline-flex items-center">
                  {currentList?.title || "List"}
                </span>
              )}

              {openPopover === "list" && canEdit && (
                <div className="absolute left-0 mt-1.5 w-[200px] z-30 rounded-card border border-line bg-card p-1.5 shadow-lift space-y-0.5">
                  {lists.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => handleMoveToList(l.id)}
                      className={`w-full px-2.5 py-1.5 rounded-ctl text-left text-[13px] flex items-center justify-between cursor-pointer ${
                        l.id === card.listId
                          ? "bg-acc-soft text-acc font-medium"
                          : "text-ink hover:bg-col"
                      }`}
                    >
                      <span className="truncate">{l.title}</span>
                      {l.id === card.listId && <Check size={13} />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div ref={actionsPopoverRef} className="flex items-center gap-1.5 relative">
              <button
                type="button"
                onClick={handleCopyLink}
                aria-label="Copy card link"
                title="Copy card link"
                className="p-1.5 rounded-ctl text-muted hover:text-ink hover:bg-col cursor-pointer"
              >
                <Link2 size={16} />
              </button>

              {canEdit && (
                <>
                  <button
                    type="button"
                    aria-label="Card actions"
                    onClick={() =>
                      setOpenPopover((prev) =>
                        prev === "actions" ? null : "actions"
                      )
                    }
                    className="p-1.5 rounded-ctl text-muted hover:text-ink hover:bg-col cursor-pointer"
                  >
                    <Ellipsis size={16} />
                  </button>

                  {openPopover === "actions" && (
                    <div className="absolute right-8 top-9 w-[200px] z-30 rounded-card border border-line bg-card p-1.5 shadow-lift space-y-0.5 text-[13px]">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenPopover(null);
                          saveFields(
                            { archived: true },
                            { bypassConflict: true }
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded-ctl text-left text-ink hover:bg-col cursor-pointer"
                      >
                        Archive card
                      </button>
                      <button
                        type="button"
                        disabled={!isOwner || deleteMutation.isPending}
                        onClick={() => {
                          setOpenPopover(null);
                          deleteMutation.mutate();
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-ctl text-left ${
                          isOwner
                            ? "text-dan hover:bg-dan-bg cursor-pointer"
                            : "text-muted opacity-60 cursor-not-allowed"
                        }`}
                      >
                        Delete card{!isOwner ? " (owner only)" : ""}
                      </button>
                    </div>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close card modal"
                className="p-1.5 rounded-ctl text-muted hover:text-ink hover:bg-col cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Title + labels */}
          <div className="space-y-3">
            {editingTitle && canEdit ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setEditingTitle(false);
                  const trimmed = title.trim();
                  if (trimmed && trimmed !== card.title) {
                    saveFields({ title: trimmed }, { bypassConflict: true });
                  } else {
                    setTitle(card.title);
                  }
                }}
              >
                <input
                  type="text"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={() => {
                    setEditingTitle(false);
                    const trimmed = title.trim();
                    if (trimmed && trimmed !== card.title) {
                      saveFields({ title: trimmed }, { bypassConflict: true });
                    } else {
                      setTitle(card.title);
                    }
                  }}
                  className="w-full font-display text-[26px] sm:text-[30px] leading-[1.15] font-normal bg-canvas border border-acc rounded-card px-2.5 py-1 text-ink focus:outline-none"
                />
              </form>
            ) : (
              <h2
                onClick={() => canEdit && setEditingTitle(true)}
                className={`font-display text-[26px] sm:text-[30px] leading-[1.15] font-normal ${
                  canEdit ? "cursor-pointer hover:opacity-85" : ""
                }`}
              >
                {card.title}
              </h2>
            )}

            <div ref={labelsPopoverRef} className="flex flex-wrap items-center gap-2 relative">
              {(card.labels || []).map((lbl, idx) => (
                <span
                  key={`${lbl.name}-${lbl.color}-${idx}`}
                  className={`rounded-chip px-2.5 py-0.5 text-[12px] font-medium inline-flex items-center gap-1 ${
                    LABEL_STYLE_MAP[lbl.color] || LABEL_STYLE_MAP.backend
                  }`}
                >
                  {lbl.name}
                  {canEdit && (
                    <button
                      type="button"
                      aria-label={`Remove label ${lbl.name}`}
                      onClick={() => toggleLabel(lbl)}
                      className="hover:opacity-70 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  )}
                </span>
              ))}

              {canEdit && (
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((prev) => {
                      if (prev === "labels") return null;
                      setLabelQuery("");
                      return "labels";
                    })
                  }
                  className="h-[24px] px-2 rounded-chip border border-line bg-canvas text-[12px] font-medium text-muted hover:text-ink inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} />
                  Label
                </button>
              )}

              {openPopover === "labels" && canEdit && (
                <div className="absolute left-0 top-8 w-[264px] z-30 rounded-card border border-line bg-card p-2.5 shadow-lift space-y-2">
                  <form onSubmit={handleCreateCustomLabel}>
                    <input
                      type="text"
                      autoFocus
                      maxLength={60}
                      value={labelQuery}
                      onChange={(e) => setLabelQuery(e.target.value)}
                      placeholder="Search or create label..."
                      className="w-full h-[30px] rounded-ctl border border-line bg-canvas px-2.5 text-[12.5px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
                    />
                  </form>

                  <div className="max-h-[180px] overflow-y-auto space-y-0.5">
                    {filteredLabels.map((preset) => {
                      const active = (card.labels || []).some(
                        (l) =>
                          l.color === preset.color &&
                          l.name.toLowerCase() === preset.name.toLowerCase()
                      );
                      return (
                        <button
                          key={`${preset.name}-${preset.color}`}
                          type="button"
                          onClick={() => toggleLabel(preset)}
                          className="w-full px-2 py-1.5 rounded-ctl flex items-center justify-between hover:bg-col cursor-pointer"
                        >
                          <span
                            className={`rounded-chip px-2 py-0.5 text-[11.5px] font-medium truncate max-w-[190px] ${
                              LABEL_STYLE_MAP[preset.color] ||
                              LABEL_STYLE_MAP.backend
                            }`}
                          >
                            {preset.name}
                          </span>
                          {active && <Check size={14} className="text-acc shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {trimmedLabelQuery && !hasExactLabelMatch && (
                    <div className="pt-2 border-t border-line space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-muted">
                          Color
                        </span>
                        <div className="flex items-center gap-1.5">
                          {LABEL_COLOR_PALETTE.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              aria-label={`Label color ${c.label}`}
                              onClick={() => setNewLabelColor(c.id)}
                              className={`w-4 h-4 rounded-full cursor-pointer ${c.swatchCls} ${
                                newLabelColor === c.id
                                  ? "ring-2 ring-acc ring-offset-1 ring-offset-card"
                                  : "opacity-75 hover:opacity-100"
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCreateCustomLabel}
                        className="w-full h-[30px] px-2.5 rounded-ctl bg-acc text-acc-on text-[12px] font-medium flex items-center justify-center gap-1.5 hover:bg-acc-hover cursor-pointer"
                      >
                        <Plus size={13} />
                        <span className="truncate">
                          Create &ldquo;{trimmedLabelQuery}&rdquo;
                        </span>
                      </button>
                    </div>
                  )}

                  {onOpenLabels && (
                    <div className="pt-1.5 border-t border-line">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenPopover(null);
                          onOpenLabels();
                        }}
                        className="w-full px-2 py-1 rounded-ctl text-left text-[12px] font-medium text-muted hover:text-ink hover:bg-col cursor-pointer"
                      >
                        Edit board labels
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Properties strip: Assignees, Due date, Reminder */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-3 border-y border-line/70">
            {/* Assignees */}
            <div ref={assigneesPopoverRef} className="relative">
              <span className="block text-[12.5px] font-semibold text-muted mb-1.5">
                Assignees
              </span>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() =>
                  canEdit &&
                  setOpenPopover((prev) =>
                    prev === "assignees" ? null : "assignees"
                  )
                }
                className={`flex items-center gap-2 text-[13px] text-ink ${
                  canEdit ? "cursor-pointer hover:opacity-80" : "cursor-default"
                }`}
              >
                {(card.assignees || []).length === 0 ? (
                  <span className="text-muted">Unassigned</span>
                ) : (
                  <span className="flex items-center gap-1.5 flex-wrap">
                    {members
                      .filter((m) =>
                        (card.assignees || []).map(String).includes(String(m.id))
                      )
                      .map((m, idx) => (
                        <span
                          key={m.id}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium ${
                            AVATAR_TONES[idx % AVATAR_TONES.length]
                          }`}
                        >
                          {m.name.split(/\s+/)[0]}
                        </span>
                      ))}
                  </span>
                )}
              </button>

              {openPopover === "assignees" && canEdit && (
                <div className="absolute left-0 top-14 w-[240px] z-30 rounded-card border border-line bg-card p-1.5 shadow-lift space-y-0.5">
                  {members.map((m) => {
                    const assigned = (card.assignees || [])
                      .map(String)
                      .includes(String(m.id));
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleAssignee(m.id)}
                        className="w-full px-2.5 py-1.5 rounded-ctl flex items-center justify-between text-[13px] text-ink hover:bg-col cursor-pointer"
                      >
                        <span className="truncate">{m.name}</span>
                        {assigned && <Check size={14} className="text-acc" />}
                      </button>
                    );
                  })}
                  <div className="pt-1 mt-1 border-t border-line flex justify-end">
                    <button
                      type="button"
                      onClick={() => setOpenPopover(null)}
                      className="px-2.5 py-1 rounded-ctl text-[12px] font-medium text-acc hover:bg-col cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Due date */}
            <div>
              <span className="block text-[12.5px] font-semibold text-muted mb-1.5">
                Due date
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {canEdit ? (
                  <>
                    <div className="relative inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => {
                          const el = dateInputRef.current;
                          if (!el) return;
                          try {
                            if (typeof el.showPicker === "function") {
                              el.showPicker();
                            } else {
                              el.focus();
                              el.click();
                            }
                          } catch {
                            el.focus();
                            el.click();
                          }
                        }}
                        className="inline-flex items-center gap-1.5 h-[28px] px-2.5 rounded-ctl border border-line bg-canvas text-[13px] hover:bg-col cursor-pointer"
                      >
                        <Calendar size={13} className="text-muted shrink-0" />
                        <span
                          className={
                            card.dueDate ? "font-medium text-ink" : "text-muted"
                          }
                        >
                          {card.dueDate
                            ? formatModalDueDate(card.dueDate)
                            : "Set due date"}
                        </span>
                      </button>
                      <input
                        ref={dateInputRef}
                        type="date"
                        tabIndex={-1}
                        aria-label="Due date"
                        value={dateInputValue}
                        onChange={(e) => {
                          const val = e.target.value;
                          saveFields(
                            {
                              dueDate: val
                                ? new Date(`${val}T12:00:00.000Z`).toISOString()
                                : null,
                            },
                            { bypassConflict: true }
                          );
                        }}
                        className="absolute left-0 top-full w-0 h-0 opacity-0 pointer-events-none"
                      />
                    </div>
                    {card.dueDate && (
                      <button
                        type="button"
                        aria-label="Clear due date"
                        onClick={() =>
                          saveFields(
                            { dueDate: null },
                            { bypassConflict: true }
                          )
                        }
                        className="p-1 rounded-chip text-muted hover:text-ink hover:bg-col cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-ink">
                    <Calendar size={13} className="text-muted shrink-0" />
                    {card.dueDate
                      ? formatModalDueDate(card.dueDate)
                      : "No due date"}
                  </span>
                )}
                {dueBadge && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-chip px-2 py-0.5 font-mono text-[11px] ${dueBadge.cls}`}
                  >
                    <Clock size={11} />
                    {dueBadge.text}
                  </span>
                )}
              </div>
            </div>

            {/* Reminder */}
            <div>
              <span className="block text-[12.5px] font-semibold text-muted mb-1.5">
                Reminder
              </span>
              {canEdit ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    aria-label="Email reminder"
                    disabled={!card.dueDate}
                    value={card.reminderOffsetMinutes ?? ""}
                    onChange={(e) => {
                      const raw = e.target.value;
                      saveFields(
                        {
                          reminderOffsetMinutes: raw ? Number(raw) : null,
                        },
                        { bypassConflict: true }
                      );
                    }}
                    className="h-[28px] rounded-ctl border border-line bg-canvas px-2 text-[12.5px] text-ink disabled:opacity-50 disabled:cursor-not-allowed focus:border-acc focus:outline-none cursor-pointer"
                  >
                    <option value="">Off</option>
                    <option value="60">1 hour before</option>
                    <option value="1440">1 day before</option>
                  </select>
                  {!card.dueDate ? (
                    <span className="text-[11.5px] text-muted">
                      Set due date first
                    </span>
                  ) : card.reminderSentAt ? (
                    <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-chip bg-acc-soft text-acc">
                      Sent
                    </span>
                  ) : null}
                </div>
              ) : (
                <span className="text-[13px] text-ink">
                  {card.reminderOffsetMinutes === 60
                    ? "1 hour before"
                    : card.reminderOffsetMinutes === 1440
                      ? "1 day before"
                      : "Off"}
                </span>
              )}
            </div>
          </div>

          {/* 409 Conflict Banner */}
          {conflictCard && (
            <div
              role="alert"
              className="rounded-card border border-soon/40 bg-soon-bg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2 text-[13px] text-soon">
                <TriangleAlert size={16} className="shrink-0 mt-0.5" />
                <span>
                  Someone else edited this card first. Choose which description
                  to keep.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDescription(conflictCard.description || "");
                    queryClient.setQueryData(["board", boardId], (prev) =>
                      prev
                        ? {
                            ...prev,
                            cards: prev.cards.map((c) =>
                              c.id === conflictCard.id ? conflictCard : c
                            ),
                          }
                        : prev
                    );
                    setConflictCard(null);
                  }}
                  className="h-[30px] px-2.5 rounded-ctl border border-soon bg-card text-[12.5px] font-medium text-soon cursor-pointer"
                >
                  Use theirs
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateMutation.mutate({
                      cardId: card.id,
                      description,
                      expectedUpdatedAt: conflictCard.updatedAt,
                    });
                  }}
                  className="h-[30px] px-2.5 rounded-ctl bg-soon text-card text-[12.5px] font-medium cursor-pointer"
                >
                  Keep mine
                </button>
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="card-description"
                className="text-[12.5px] font-semibold text-muted"
              >
                Description
              </label>
              {savedFlag && (
                <span className="font-mono text-[11px] text-acc">Saved</span>
              )}
            </div>
            {canEdit ? (
              <textarea
                id="card-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() => {
                  if (description !== (card.description || "")) {
                    saveFields({ description });
                  }
                }}
                placeholder="Add context, acceptance criteria, or notes..."
                className="w-full rounded-card border border-line bg-canvas p-3 text-[14px] leading-[1.45] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
              />
            ) : (
              <p className="text-[14px] leading-[1.45] text-ink whitespace-pre-wrap">
                {card.description || "No description."}
              </p>
            )}
          </div>

          {/* Checklist */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <span className="text-[12.5px] font-semibold text-muted">
                Checklist
              </span>
              {totalCheck > 0 && (
                <>
                  <span className="font-mono text-[11.5px] text-muted">
                    {doneCheck} of {totalCheck}
                  </span>
                  <div className="w-24 h-1.5 rounded-full bg-col overflow-hidden">
                    <div
                      className="h-full bg-acc transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </>
              )}
            </div>

            <ul className="space-y-1.5">
              {(card.checklist || []).map((item, idx) => (
                <li
                  key={item.id || idx}
                  className="flex items-center justify-between gap-2 group"
                >
                  <label className="flex items-center gap-2.5 text-[13.5px] text-ink cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={item.done}
                      disabled={!canEdit}
                      onChange={() => handleChecklistToggle(idx)}
                      className="accent-[var(--acc)] w-4 h-4 rounded"
                    />
                    <span className={item.done ? "line-through text-muted" : ""}>
                      {item.text}
                    </span>
                  </label>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleDeleteChecklistItem(idx)}
                      aria-label="Remove checklist item"
                      className="opacity-0 group-hover:opacity-100 p-1 text-muted hover:text-dan cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {canEdit && (
              <form onSubmit={handleAddChecklistItem} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newCheckText}
                  onChange={(e) => setNewCheckText(e.target.value)}
                  placeholder="Add an item"
                  className="flex-1 h-[32px] rounded-ctl border border-line bg-canvas px-2.5 text-[13px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newCheckText.trim()}
                  className="h-[32px] px-3 rounded-ctl border border-line bg-card text-[12.5px] font-medium text-ink hover:bg-col disabled:opacity-50 cursor-pointer"
                >
                  Add
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Right column: Live comments & replies */}
        <CommentsPanel
          cardId={card.id}
          boardId={boardId}
          members={members}
          canEdit={canEdit}
          isOwner={isOwner}
          typingUsers={typingUsers}
          highlightCommentId={highlightCommentId}
          onTyping={onTyping}
        />
      </div>
    </div>
  );
}

export function CardModal({
  card,
  boardId,
  boardLabels,
  lists,
  cards,
  members,
  role,
  typingUsers,
  highlightCommentId,
  onTyping,
  onOpenLabels,
  onClose,
}) {
  if (!card) return null;

  return (
    <CardModalInner
      key={card.id}
      card={card}
      boardId={boardId}
      boardLabels={boardLabels}
      lists={lists}
      cards={cards}
      members={members}
      role={role}
      typingUsers={typingUsers}
      highlightCommentId={highlightCommentId}
      onTyping={onTyping}
      onOpenLabels={onOpenLabels}
      onClose={onClose}
    />
  );
}
