import { useEffect, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Ellipsis } from "lucide-react";
import { LIST_COLORS, LIST_COLOR_MAP } from "../../constants/boardColors";
import { CardItem } from "./CardItem";
import { QuickAddCard } from "./QuickAddCard";

export function ListColumn({
  list,
  cards,
  membersById,
  editingByCard = {},
  settledCardIds = {},
  dimmedCardIds = null,
  canEdit,
  isQuickAddOpen,
  onOpenQuickAdd,
  onCloseQuickAdd,
  onCreateCard,
  isCreatingCard,
  onUpdateList,
  onOpenCard,
}) {
  const { setNodeRef } = useDroppable({
    id: list.id,
    data: { type: "list", list },
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [titleInput, setTitleInput] = useState(list.title);
  const [editingLimit, setEditingLimit] = useState(false);
  const [limitInput, setLimitInput] = useState(
    list.limit ? String(list.limit) : ""
  );
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onMouseDown(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const listTone = LIST_COLOR_MAP[list.color] || LIST_COLOR_MAP.default;
  const atLimit =
    typeof list.limit === "number" && cards.length >= list.limit;

  async function handleRenameSubmit(e) {
    e.preventDefault();
    const trimmed = titleInput.trim();
    setRenaming(false);
    if (trimmed && trimmed !== list.title) {
      await onUpdateList({ listId: list.id, title: trimmed });
    } else {
      setTitleInput(list.title);
    }
  }

  async function handleLimitSubmit(e) {
    e.preventDefault();
    setEditingLimit(false);
    const parsed = limitInput.trim() ? Number(limitInput.trim()) : null;
    if (parsed === null || (Number.isInteger(parsed) && parsed >= 1 && parsed <= 100)) {
      await onUpdateList({ listId: list.id, limit: parsed });
    }
  }

  return (
    <section
      aria-label={list.title}
      className={`w-[256px] shrink-0 rounded-list border p-2.5 flex flex-col max-h-full transition-colors ${listTone.colClass}`}
    >
      {/* List header */}
      <div ref={menuRef} className="relative flex items-center justify-between gap-2 px-1 pb-2.5">
        {renaming ? (
          <form onSubmit={handleRenameSubmit} className="flex-1">
            <input
              type="text"
              autoFocus
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              onBlur={handleRenameSubmit}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setTitleInput(list.title);
                  setRenaming(false);
                }
              }}
              className="w-full h-[28px] rounded-ctl border border-acc bg-card px-2 text-[13.5px] font-semibold text-ink focus:outline-none"
            />
          </form>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            {list.color && list.color !== "default" && (
              <span
                className={`w-2 h-2 shrink-0 rounded-full ${listTone.dotClass}`}
              />
            )}
            <h2 className="text-[13.5px] font-semibold text-ink truncate">
              {list.title}
            </h2>
            <span className="font-mono text-[11.5px] text-muted">
              {cards.length}
            </span>
            {typeof list.limit === "number" && (
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded-chip ${
                  atLimit
                    ? "bg-soon-bg text-soon font-medium"
                    : "bg-card text-muted"
                }`}
              >
                {cards.length}/{list.limit} limit
              </span>
            )}
          </div>
        )}

        {canEdit && (
          <button
            type="button"
            aria-label={`Menu for ${list.title}`}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="p-1 rounded-ctl text-muted hover:text-ink hover:bg-card/60 cursor-pointer"
          >
            <Ellipsis size={15} />
          </button>
        )}

        {menuOpen && canEdit && (
          <div className="absolute right-0 top-8 w-[196px] z-30 rounded-card border border-line bg-card p-1.5 shadow-lift space-y-1 text-[13px]">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setTitleInput(list.title);
                setRenaming(true);
              }}
              className="w-full px-2.5 py-1.5 rounded-ctl text-left text-ink hover:bg-col cursor-pointer"
            >
              Rename list
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setLimitInput(list.limit ? String(list.limit) : "");
                setEditingLimit(true);
              }}
              className="w-full px-2.5 py-1.5 rounded-ctl text-left text-ink hover:bg-col cursor-pointer"
            >
              Set list limit
            </button>

            <div className="px-2.5 py-1.5 border-y border-line space-y-1.5">
              <span className="block text-[11.5px] font-medium text-muted">
                Color
              </span>
              <div className="flex items-center gap-1.5">
                {LIST_COLORS.map((c) => {
                  const active = (list.color || "default") === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={`Set list color ${c.name}`}
                      onClick={() => {
                        setMenuOpen(false);
                        onUpdateList({ listId: list.id, color: c.id });
                      }}
                      className={`w-5 h-5 rounded-[5px] border cursor-pointer ${
                        c.swatchClass
                      } ${
                        active ? "border-2 border-acc" : "border-line"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onUpdateList({ listId: list.id, archived: true });
              }}
              className="w-full px-2.5 py-1.5 rounded-ctl text-left text-dan hover:bg-dan-bg cursor-pointer"
            >
              Archive list
            </button>
          </div>
        )}
      </div>

      {editingLimit && (
        <form onSubmit={handleLimitSubmit} className="mb-2 flex items-center gap-1.5 px-1">
          <input
            type="number"
            min={1}
            max={100}
            autoFocus
            value={limitInput}
            onChange={(e) => setLimitInput(e.target.value)}
            placeholder="No limit"
            className="w-24 h-[28px] rounded-ctl border border-acc bg-card px-2 font-mono text-[12px] text-ink focus:outline-none"
          />
          <button
            type="submit"
            className="h-[28px] px-2.5 rounded-ctl bg-acc text-acc-on text-[12px] font-medium cursor-pointer"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditingLimit(false)}
            className="h-[28px] px-2 text-[12px] text-muted hover:text-ink cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Cards container */}
      <div ref={setNodeRef} className="flex-1 min-h-[48px] space-y-2">
        <SortableContext
          items={cards.map((c) => c.id)}
          strategy={verticalListSortingStrategy}
        >
          {cards.map((card) => (
            <CardItem
              key={card.id}
              card={card}
              membersById={membersById}
              editingBy={editingByCard[card.id]}
              isSettled={Boolean(settledCardIds[card.id])}
              isDimmed={dimmedCardIds ? dimmedCardIds.has(card.id) : false}
              canEdit={canEdit}
              onOpen={onOpenCard}
            />
          ))}
        </SortableContext>

        {cards.length === 0 && (
          <p className="px-1.5 py-3 text-[12.5px] text-muted">
            {canEdit ? "Nothing here. Drag a card in, or press N." : "No cards."}
          </p>
        )}
      </div>

      {canEdit && (
        <div className="pt-2">
          <QuickAddCard
            isOpen={isQuickAddOpen}
            onOpen={onOpenQuickAdd}
            onClose={onCloseQuickAdd}
            onCreate={(title) => onCreateCard({ listId: list.id, title })}
            isPending={isCreatingCard}
          />
        </div>
      )}
    </section>
  );
}