import { useState } from "react";
import { Activity, Ellipsis, Lock } from "lucide-react";
import { BOARD_COLORS } from "../../constants/boardColors";
import { PresenceAvatars } from "./PresenceAvatars";

export function BoardHeader({
  board,
  cardCount,
  listCount,
  role,
  ownerName,
  presenceUsers = [],
  membersById,
  isOffline = false,
  activityOpen = false,
  onToggleActivity,
  onUpdateBoard,
  onDeleteBoard,
}) {
  const canEdit = role !== "viewer";
  const isOwner = role === "owner";

  const [renaming, setRenaming] = useState(false);
  const [titleInput, setTitleInput] = useState(board.title);
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleRenameSubmit(e) {
    e.preventDefault();
    const trimmed = titleInput.trim();
    setRenaming(false);
    if (trimmed && trimmed !== board.title) {
      await onUpdateBoard({ title: trimmed });
    } else {
      setTitleInput(board.title);
    }
  }

  return (
    <div className="pt-1 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        {renaming && canEdit ? (
          <form onSubmit={handleRenameSubmit}>
            <input
              type="text"
              autoFocus
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              onBlur={handleRenameSubmit}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setTitleInput(board.title);
                  setRenaming(false);
                }
              }}
              className="font-display text-[30px] leading-[1.15] font-normal bg-card border border-acc rounded-card px-2.5 py-0.5 text-ink focus:outline-none"
            />
          </form>
        ) : (
          <h1
            onClick={() => {
              if (canEdit) {
                setTitleInput(board.title);
                setRenaming(true);
              }
            }}
            title={canEdit ? "Click to rename board" : undefined}
            className={`font-display text-[30px] sm:text-[34px] leading-[1.15] font-normal ${
              canEdit ? "cursor-pointer hover:opacity-85" : ""
            }`}
          >
            {board.title}
          </h1>
        )}

        <p className="mt-1 text-[13.5px] text-muted">
          {cardCount} {cardCount === 1 ? "card" : "cards"} in {listCount}{" "}
          {listCount === 1 ? "list" : "lists"}
          {!canEdit && ownerName ? `. Ask ${ownerName} for edit access` : ""}
          {isOffline ? " · Reconnecting" : ""}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0 relative">
        <PresenceAvatars users={presenceUsers} membersById={membersById} />

        <button
          type="button"
          aria-pressed={activityOpen}
          onClick={onToggleActivity}
          title="Toggle activity (Shift+A)"
          className={`h-[34px] px-3 rounded-ctl border text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            activityOpen
              ? "border-acc bg-acc-soft text-acc"
              : "border-line bg-card text-muted hover:text-ink"
          }`}
        >
          <Activity size={14} />
          Activity
        </button>

        {!canEdit && (
          <span className="h-[34px] px-3 rounded-ctl border border-line bg-card text-[13px] font-medium text-muted inline-flex items-center gap-1.5">
            <Lock size={14} />
            View only
          </span>
        )}

        {canEdit && (
          <>
            <button
              type="button"
              aria-label="Board menu"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="w-[34px] h-[34px] rounded-ctl border border-line bg-card text-muted hover:text-ink flex items-center justify-center cursor-pointer"
            >
              <Ellipsis size={16} />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-10 w-[216px] z-30 rounded-card border border-line bg-card p-1.5 shadow-lift space-y-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setTitleInput(board.title);
                    setRenaming(true);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-ctl text-left text-ink hover:bg-col cursor-pointer"
                >
                  Rename board
                </button>

                <div className="px-2.5 py-1.5 space-y-1.5">
                  <span className="block text-[11.5px] font-medium text-muted">
                    Background
                  </span>
                  <div className="flex items-center gap-1.5">
                    {BOARD_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-label={`Set color ${c.name}`}
                        onClick={() => {
                          setMenuOpen(false);
                          onUpdateBoard({ color: c.id });
                        }}
                        className={`w-5 h-5 rounded-[5px] border cursor-pointer ${
                          c.bandBg
                        } ${
                          board.color === c.id
                            ? "border-2 border-acc"
                            : "border-line"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="border-t border-line pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onUpdateBoard({ archived: true });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-ctl text-left text-ink hover:bg-col cursor-pointer"
                  >
                    Archive board
                  </button>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDeleteBoard();
                      }}
                      className="w-full px-2.5 py-1.5 rounded-ctl text-left text-dan hover:bg-dan-bg cursor-pointer"
                    >
                      Delete board
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}