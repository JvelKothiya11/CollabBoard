import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { getApiErrorMessage } from "../../api/auth.api";
import { createBoardRequest } from "../../api/boards.api";
import {
  BOARD_COLOR_MAP,
  BOARD_COLORS,
  BOARD_TEMPLATES,
} from "../../constants/boardColors";
import { useToastStore } from "../../store/toastStore";

function TemplatePreview({ count }) {
  if (count === 0) return <div className="h-[38px]" />;

  return (
    <div className="grid grid-cols-4 gap-1 h-[38px] items-start">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[4px] bg-col border border-line/70 p-1 space-y-1"
        >
          <div className="h-1.5 w-full rounded-[2px] bg-card" />
          <div className="h-1.5 w-4/5 rounded-[2px] bg-card" />
        </div>
      ))}
    </div>
  );
}

export function NewBoardDialog({ open, workspaceId, onClose }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState("sprint");
  const [color, setColor] = useState("blue");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const createMutation = useMutation({
    mutationFn: createBoardRequest,
    onSuccess: async (board) => {
      await queryClient.invalidateQueries({
        queryKey: ["boards", workspaceId],
      });
      addToast({ message: `Created ${board.title}` });
      setTitle("");
      setTemplate("sprint");
      setColor("blue");
      setError("");
      onClose();
      navigate(`/boards/${board.id}`);
    },
    onError: (err) => {
      setError(getApiErrorMessage(err, "Could not create board."));
    },
  });

  if (!open || !workspaceId) return null;

  const selectedColorName = BOARD_COLOR_MAP[color]?.name || "Blue";

  function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!title.trim()) {
      setError("Board name is required.");
      return;
    }
    createMutation.mutate({
      workspaceId,
      title: title.trim(),
      color,
      template,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-board-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--overlay)]"
    >
      <div className="w-full max-w-[640px] rounded-modal border border-line bg-card p-6 shadow-lift">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="new-board-title"
            className="font-display text-[28px] leading-[1.15] font-normal"
          >
            New board
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new board dialog"
            className="p-1 rounded-ctl text-muted hover:text-ink cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-ctl bg-dan-bg text-dan px-3.5 py-2.5 text-[13px]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="new-board-name"
              className="block text-[12.5px] font-semibold text-muted mb-1.5"
            >
              Name
            </label>
            <input
              id="new-board-name"
              type="text"
              required
              maxLength={100}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q1 Product Roadmap"
              className="w-full h-[40px] rounded-card border border-line bg-canvas px-3.5 text-[14px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-[12.5px] font-semibold text-muted mb-2">
              Start from
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {BOARD_TEMPLATES.map((tpl) => {
                const selected = template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplate(tpl.id)}
                    className={`relative rounded-card border p-3 text-left cursor-pointer transition-colors ${
                      selected
                        ? "border-acc bg-acc-soft/50"
                        : "border-line bg-canvas hover:bg-col"
                    }`}
                  >
                    {selected && (
                      <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-acc text-acc-on flex items-center justify-center">
                        <Check size={11} strokeWidth={2.5} />
                      </span>
                    )}
                    <TemplatePreview count={tpl.lists.length} />
                    <p className="mt-2.5 text-[13px] font-semibold text-ink">
                      {tpl.title}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted leading-snug">
                      {tpl.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-[12.5px] font-semibold text-muted mb-2">
              Background: {selectedColorName}
            </span>
            <div className="flex items-center gap-2.5">
              {BOARD_COLORS.map((swatch) => {
                const selected = color === swatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    aria-label={`Background ${swatch.name}`}
                    aria-pressed={selected}
                    onClick={() => setColor(swatch.id)}
                    className={`w-8 h-8 rounded-ctl border cursor-pointer transition-transform ${
                      swatch.bandBg
                    } ${
                      selected
                        ? "border-2 border-acc scale-105"
                        : "border-line hover:scale-105"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[12.5px] text-muted">
              {template === "blank"
                ? "Add your own lists once the board opens."
                : "The first list is ready for your first card."}
            </p>
            <div className="flex items-center gap-2 self-end">
              <button
                type="button"
                onClick={onClose}
                className="h-[36px] px-3.5 rounded-ctl border border-line bg-card text-[13.5px] font-medium text-ink hover:bg-col cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="h-[36px] px-4 rounded-ctl bg-acc text-acc-on text-[13.5px] font-medium inline-flex items-center gap-2 hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {createMutation.isPending ? "Creating" : "Create board"}
                <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded-chip bg-black/15 font-mono text-[10.5px]">
                  Enter
                </kbd>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}