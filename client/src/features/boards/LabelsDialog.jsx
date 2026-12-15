import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { getApiErrorMessage } from "../../api/auth.api";
import {
  createBoardLabelRequest,
  deleteBoardLabelRequest,
  updateBoardLabelRequest,
} from "../../api/boards.api";
import { LABEL_COLOR_PALETTE, LABEL_STYLE_MAP } from "../../constants/labelColors";
import { useToastStore } from "../../store/toastStore";

export function LabelsDialog({ isOpen, onClose, boardId, labels = [], role }) {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const canEdit = role !== "viewer";
  const isOwner = role === "owner";

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("backend");
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("backend");

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const createMutation = useMutation({
    mutationFn: ({ name, color }) =>
      createBoardLabelRequest({ boardId, name, color }),
    onSuccess: async () => {
      setNewName("");
      await queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err), tone: "danger" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ labelId, name, color }) =>
      updateBoardLabelRequest({ boardId, labelId, name, color }),
    onSuccess: async () => {
      setEditingId(null);
      await queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err), tone: "danger" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (labelId) =>
      deleteBoardLabelRequest({ boardId, labelId }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err), tone: "danger" });
    },
  });

  if (!isOpen) return null;

  function handleCreate(e) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || !canEdit || createMutation.isPending) return;
    createMutation.mutate({ name: trimmed, color: newColor });
  }

  function startEdit(label) {
    setEditingId(label.id);
    setEditName(label.name);
    setEditColor(label.color);
  }

  function handleSaveEdit(e) {
    e.preventDefault();
    const trimmed = editName.trim();
    if (!trimmed || !editingId || updateMutation.isPending) return;
    updateMutation.mutate({
      labelId: editingId,
      name: trimmed,
      color: editColor,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Board labels"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--overlay)]"
    >
      <div className="w-full max-w-[460px] rounded-modal border border-line bg-card p-6 shadow-lift space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[22px] leading-tight text-ink">
              Board labels
            </h2>
            <p className="mt-1 text-[13px] text-muted">
              {isOwner
                ? "Create, rename, recolor, or delete labels across this board."
                : canEdit
                  ? "Editors can create and edit labels. Only owners can delete them."
                  : "View only — ask a board owner or editor to update labels."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close labels dialog"
            className="p-1.5 rounded-ctl text-muted hover:text-ink hover:bg-col cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>

        <div className="max-h-[280px] overflow-y-auto space-y-2 pr-1">
          {labels.length === 0 ? (
            <p className="text-[13px] text-muted py-2">
              No labels on this board yet.
            </p>
          ) : (
            labels.map((lbl) =>
              editingId === lbl.id ? (
                <form
                  key={lbl.id}
                  onSubmit={handleSaveEdit}
                  className="rounded-card border border-acc bg-canvas p-2.5 space-y-2.5"
                >
                  <input
                    type="text"
                    autoFocus
                    maxLength={60}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full h-[32px] rounded-ctl border border-line bg-card px-2.5 text-[13px] text-ink focus:border-acc focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {LABEL_COLOR_PALETTE.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          aria-label={`Color ${c.label}`}
                          onClick={() => setEditColor(c.id)}
                          className={`w-4 h-4 rounded-full cursor-pointer ${c.swatchCls} ${
                            editColor === c.id
                              ? "ring-2 ring-acc ring-offset-1 ring-offset-canvas"
                              : "opacity-75 hover:opacity-100"
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="submit"
                        disabled={updateMutation.isPending || !editName.trim()}
                        className="h-[28px] px-2.5 rounded-ctl bg-acc text-acc-on text-[12px] font-medium disabled:opacity-50 cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="h-[28px] px-2 text-[12px] text-muted hover:text-ink cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                <div
                  key={lbl.id || `${lbl.name}-${lbl.color}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-ctl border border-line/70 bg-canvas/60"
                >
                  <span
                    className={`rounded-chip px-2.5 py-0.5 text-[12px] font-medium truncate max-w-[260px] ${
                      LABEL_STYLE_MAP[lbl.color] || LABEL_STYLE_MAP.backend
                    }`}
                  >
                    {lbl.name}
                  </span>

                  {canEdit && lbl.id && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit label ${lbl.name}`}
                        onClick={() => startEdit(lbl)}
                        className="p-1.5 rounded-ctl text-muted hover:text-ink hover:bg-col cursor-pointer"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete label ${lbl.name}`}
                        disabled={!isOwner || deleteMutation.isPending}
                        title={isOwner ? "Delete from board & all cards" : "Owner only"}
                        onClick={() => deleteMutation.mutate(lbl.id)}
                        className="p-1.5 rounded-ctl text-muted hover:text-dan hover:bg-dan-bg disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              )
            )
          )}
        </div>

        {canEdit && (
          <form
            onSubmit={handleCreate}
            className="pt-3 border-t border-line space-y-3"
          >
            <span className="block text-[12.5px] font-semibold text-ink">
              New label
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={60}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Label name"
                className="flex-1 h-[34px] rounded-ctl border border-line bg-canvas px-3 text-[13px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newName.trim() || createMutation.isPending}
                className="h-[34px] px-3 rounded-ctl bg-acc text-acc-on text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-acc-hover disabled:opacity-50 cursor-pointer"
              >
                <Plus size={14} />
                Add
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-muted">Color:</span>
              <div className="flex items-center gap-1.5">
                {LABEL_COLOR_PALETTE.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`New label color ${c.label}`}
                    onClick={() => setNewColor(c.id)}
                    className={`w-4 h-4 rounded-full cursor-pointer ${c.swatchCls} ${
                      newColor === c.id
                        ? "ring-2 ring-acc ring-offset-1 ring-offset-card"
                        : "opacity-75 hover:opacity-100"
                    }`}
                  />
                ))}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
