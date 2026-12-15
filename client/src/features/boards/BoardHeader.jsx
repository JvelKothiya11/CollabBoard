import { useEffect, useRef, useState } from "react";
import { Activity, Ellipsis, Lock, SlidersHorizontal, X } from "lucide-react";
import { BOARD_COLORS } from "../../constants/boardColors";
import { FilterPopover } from "./FilterPopover";
import { PresenceAvatars } from "./PresenceAvatars";

export function BoardHeader({
  board,
  cardCount,
  listCount,
  role,
  ownerName,
  presenceUsers = [],
  members = [],
  availableLabels,
  membersById,
  currentUserId,
  isOffline = false,
  filterOpen = false,
  onToggleFilter,
  filters,
  filterChips = [],
  matchCount = 0,
  onToggleFilterValue,
  onClearFilters,
  activityOpen = false,
  onToggleActivity,
  onOpenLabels,
  onUpdateBoard,
  onDeleteBoard,
}) {
  const canEdit = role !== "viewer";
  const isOwner = role === "owner";

  const [renaming, setRenaming] = useState(false);
  const [titleInput, setTitleInput] = useState(board.title);
  const [menuOpen, setMenuOpen] = useState(false);
  const filterWrapRef = useRef(null);
  const menuWrapRef = useRef(null);

  useEffect(() => {
    if (!filterOpen && !menuOpen) return;
    function onMouseDown(e) {
      if (
        filterOpen &&
        filterWrapRef.current &&
        !filterWrapRef.current.contains(e.target)
      ) {
        onToggleFilter?.(false);
      }
      if (
        menuOpen &&
        menuWrapRef.current &&
        !menuWrapRef.current.contains(e.target)
      ) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key !== "Escape") return;
      if (filterOpen) onToggleFilter?.(false);
      if (menuOpen) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filterOpen, menuOpen, onToggleFilter]);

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

      <div className="flex flex-wrap items-center gap-2 shrink-0 relative">
        <PresenceAvatars users={presenceUsers} membersById={membersById} />

        {filterChips.map((chip) => (
          <button
            key={`${chip.key}-${chip.value}`}
            type="button"
            onClick={() => onToggleFilterValue?.(chip.key, chip.value)}
            title={`Remove ${chip.label} filter`}
            className="h-[28px] px-2.5 rounded-chip border border-acc/40 bg-acc-soft text-acc text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-acc-soft/80 cursor-pointer"
          >
            <span>{chip.label}</span>
            <X size={12} />
          </button>
        ))}

        <div ref={filterWrapRef} className="relative">
          <button
            type="button"
            aria-expanded={filterOpen}
            aria-pressed={filterOpen || filterChips.length > 0}
            onClick={() => onToggleFilter?.()}
            title="Filter cards (F)"
            className={`h-[34px] px-3 rounded-ctl border text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              filterOpen || filterChips.length > 0
                ? "border-acc bg-acc-soft text-acc"
                : "border-line bg-card text-muted hover:text-ink"
            }`}
          >
            <SlidersHorizontal size={14} />
            Filter
            {filterChips.length > 0 && (
              <span className="font-mono text-[11px] bg-acc text-acc-on rounded-full px-1.5 leading-[16px]">
                {filterChips.length}
              </span>
            )}
          </button>

          {filterOpen && filters && (
            <div className="absolute right-0 top-10 z-30">
              <FilterPopover
                filters={filters}
                members={members}
                availableLabels={availableLabels}
                currentUserId={currentUserId}
                matchCount={matchCount}
                totalCount={cardCount}
                onToggleFilter={onToggleFilterValue}
                onClearFilters={onClearFilters}
              />
            </div>
          )}
        </div>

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
          <div ref={menuWrapRef} className="relative">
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
                      onOpenLabels?.();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-ctl text-left text-ink hover:bg-col cursor-pointer"
                  >
                    Edit labels
                  </button>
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
          </div>
        )}
      </div>
    </div>
  );
}