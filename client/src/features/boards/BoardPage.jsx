import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Plus, WifiOff } from "lucide-react";
import { getApiErrorMessage } from "../../api/auth.api";
import {
  createCardRequest,
  createListRequest,
  deleteBoardRequest,
  getBoardDetailsRequest,
  moveCardRequest,
  updateBoardRequest,
  updateListRequest,
} from "../../api/boards.api";
import { useBoardSocket } from "../../hooks/useBoardSocket";
import { collectBoardLabels } from "../../constants/labelColors";
import { useAuthStore } from "../../store/authStore";
import { useRecentStore } from "../../store/recentStore";
import { useToastStore } from "../../store/toastStore";
import {
  DUE_FILTERS,
  cardMatchesFilters,
  clearFiltersInParams,
  hasActiveFilters,
  parseBoardFilters,
  toggleFilterInParams,
} from "../../utils/cardFilter";
import { calculatePosition } from "../../utils/positioning";
import { ActivityDrawer } from "./ActivityDrawer";
import { BoardHeader } from "./BoardHeader";
import { CardOverlay } from "./CardItem";
import { CardModal } from "./CardModal";
import { LabelsDialog } from "./LabelsDialog";
import { ListColumn } from "./ListColumn";
import { LiveCursors } from "./LiveCursors";

export function BoardPage() {
  const { boardId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const recordRecent = useRecentStore((s) => s.recordRecent);
  const addToast = useToastStore((s) => s.addToast);
  const { activeWorkspace, workspaceDetails } = useOutletContext();

  const [quickAddListId, setQuickAddListId] = useState(null);
  const [addingList, setAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState("");
  const [activeCardId, setActiveCardId] = useState(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [labelsOpen, setLabelsOpen] = useState(false);
  const dragSnapshotRef = useRef(null);
  const boardContainerRef = useRef(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const boardQuery = useQuery({
    queryKey: ["board", boardId],
    queryFn: () => getBoardDetailsRequest(boardId),
    enabled: Boolean(boardId),
  });

  const membersById = useMemo(() => {
    const map = new Map();
    (workspaceDetails?.members || []).forEach((m, index) => {
      map.set(String(m.id), { ...m, colorIndex: index });
    });
    return map;
  }, [workspaceDetails?.members]);

  const ownerName = useMemo(() => {
    const owner = (workspaceDetails?.members || []).find(
      (m) => m.role === "owner"
    );
    return owner?.name || "the workspace owner";
  }, [workspaceDetails?.members]);

  const boardData = boardQuery.data;
  const lists = useMemo(() => boardData?.lists || [], [boardData?.lists]);
  const cards = useMemo(() => boardData?.cards || [], [boardData?.cards]);
  const canEdit = (boardData?.role || activeWorkspace?.role) !== "viewer";
  const openCardId = searchParams.get("card");
  const highlightCommentId = searchParams.get("comment");
  const openCard = useMemo(
    () => cards.find((c) => c.id === openCardId) || null,
    [cards, openCardId]
  );

  useEffect(() => {
    if (!boardData?.board?.id) return;
    recordRecent({
      id: boardData.board.id,
      type: "board",
      title: boardData.board.title,
      subtitle: "Board",
      path: `/boards/${boardData.board.id}`,
    });
  }, [boardData?.board?.id, boardData?.board?.title, recordRecent]);

  useEffect(() => {
    if (!openCard) return;
    recordRecent({
      id: openCard.id,
      type: "card",
      title: openCard.title,
      subtitle: boardData?.board?.title || "Card",
      path: `/boards/${boardId}?card=${openCard.id}`,
    });
  }, [openCard, boardId, boardData?.board?.title, recordRecent]);

  const filters = useMemo(
    () => parseBoardFilters(searchParams),
    [searchParams]
  );

  const boardLabels = useMemo(
    () => collectBoardLabels(cards, boardData?.board?.labels),
    [cards, boardData?.board?.labels]
  );

  const filtersActive = hasActiveFilters(filters);

  const { dimmedCardIds, matchCount } = useMemo(() => {
    if (!filtersActive) {
      return { dimmedCardIds: null, matchCount: cards.length };
    }
    const dimmed = new Set();
    let matches = 0;
    for (const c of cards) {
      if (cardMatchesFilters(c, filters, { currentUserId: currentUser?.id })) {
        matches += 1;
      } else {
        dimmed.add(c.id);
      }
    }
    return { dimmedCardIds: dimmed, matchCount: matches };
  }, [cards, filters, filtersActive, currentUser?.id]);

  const filterChips = useMemo(() => {
    const chips = [];
    for (const val of filters.assignee) {
      const label =
        val === "me"
          ? "Me"
          : val === "unassigned"
            ? "Unassigned"
            : membersById.get(val)?.name || "Member";
      chips.push({ key: "assignee", value: val, label });
    }
    for (const val of filters.label) {
      const found = boardLabels.find(
        (l) => l.name.toLowerCase() === val.toLowerCase()
      );
      chips.push({ key: "label", value: val, label: found?.name || val });
    }
    for (const val of filters.due) {
      const found = DUE_FILTERS.find((d) => d.id === val);
      chips.push({ key: "due", value: val, label: found?.label || val });
    }
    return chips;
  }, [filters, membersById, boardLabels]);

  const handleToggleFilter = useCallback((explicit) => {
    setFilterOpen((prev) =>
      typeof explicit === "boolean" ? explicit : !prev
    );
  }, []);

  const handleToggleFilterValue = useCallback(
    (key, value) => {
      setSearchParams((prev) => toggleFilterInParams(prev, key, value));
    },
    [setSearchParams]
  );

  const handleClearFilters = useCallback(() => {
    setSearchParams((prev) => clearFiltersInParams(prev));
  }, [setSearchParams]);

  const closeCardModal = useCallback(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("card");
      next.delete("comment");
      return next;
    });
  }, [setSearchParams]);

  const handleRemoteBoardArchived = useCallback(
    (archivedBoard) => {
      queryClient.invalidateQueries({
        queryKey: ["boards", activeWorkspace?.id],
      });
      addToast({ message: `"${archivedBoard.title}" was archived` });
      navigate("/");
    },
    [queryClient, activeWorkspace?.id, addToast, navigate]
  );

  const handleAccessRevoked = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    addToast({
      message: "Your access to this board was removed",
      tone: "danger",
    });
    navigate("/");
  }, [queryClient, addToast, navigate]);

  const {
    presenceUsers,
    cursors,
    editingByCard,
    typingByCard,
    settledCardIds,
    isOffline,
    emitCursorMove,
    emitTyping,
    retryConnection,
  } = useBoardSocket({
    boardId,
    openCardId,
    onCardDeleted: closeCardModal,
    onBoardArchived: handleRemoteBoardArchived,
    onAccessRevoked: handleAccessRevoked,
  });

  // Keyboard shortcuts: N adds card, Shift+A toggles Activity, F toggles Filter
  useEffect(() => {
    function onKeyDown(e) {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (openCardId) return;

      if (e.shiftKey && (e.key === "A" || e.key === "a")) {
        e.preventDefault();
        setActivityOpen((prev) => !prev);
        return;
      }

      if (!e.ctrlKey && !e.metaKey && (e.key === "f" || e.key === "F")) {
        e.preventDefault();
        setFilterOpen((prev) => !prev);
        return;
      }

      if (canEdit && lists.length > 0 && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        setQuickAddListId(lists[0].id);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canEdit, lists, openCardId]);

  const updateBoardMutation = useMutation({
    mutationFn: (payload) => updateBoardRequest({ boardId, ...payload }),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({
        queryKey: ["boards", activeWorkspace?.id],
      });
      if (updated.archived) {
        addToast({ message: `Archived "${updated.title}"` });
        navigate("/");
      } else {
        await queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      }
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err, "Could not update board.") });
    },
  });

  const deleteBoardMutation = useMutation({
    mutationFn: () => deleteBoardRequest(boardId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["boards", activeWorkspace?.id],
      });
      addToast({ message: "Board deleted" });
      navigate("/");
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err, "Could not delete board.") });
    },
  });

  const createListMutation = useMutation({
    mutationFn: ({ title }) => createListRequest({ boardId, title }),
    onSuccess: async () => {
      setNewListTitle("");
      setAddingList(false);
      await queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err, "Could not create list.") });
    },
  });

  const updateListMutation = useMutation({
    mutationFn: updateListRequest,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err, "Could not update list.") });
    },
  });

  const createCardMutation = useMutation({
    mutationFn: createCardRequest,
    onSuccess: (created) => {
      queryClient.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        return { ...prev, cards: [...prev.cards, created] };
      });
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err, "Could not add card.") });
    },
  });

  const moveCardMutation = useMutation({
    mutationFn: moveCardRequest,
    onSuccess: async (result) => {
      if (result.rebalanced) {
        await queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      } else {
        queryClient.setQueryData(["board", boardId], (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            cards: prev.cards.map((c) =>
              c.id === result.card.id ? result.card : c
            ),
          };
        });
      }
    },
    onError: (err, variables) => {
      if (dragSnapshotRef.current) {
        queryClient.setQueryData(["board", boardId], (prev) =>
          prev ? { ...prev, cards: dragSnapshotRef.current } : prev
        );
      }
      addToast({
        message: getApiErrorMessage(
          err,
          `Could not move card (${variables.cardId}). Restored previous position.`
        ),
      });
    },
  });

  const cardsByList = useMemo(() => {
    const grouped = new Map();
    lists.forEach((l) => grouped.set(l.id, []));
    cards.forEach((c) => {
      const bucket = grouped.get(c.listId);
      if (bucket) bucket.push(c);
    });
    return grouped;
  }, [lists, cards]);

  const activeCard = useMemo(
    () => cards.find((c) => c.id === activeCardId) || null,
    [cards, activeCardId]
  );

  function handleDragStart(event) {
    dragSnapshotRef.current = cards;
    setActiveCardId(String(event.active.id));
  }

  function handleDragOver(event) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    queryClient.setQueryData(["board", boardId], (prev) => {
      if (!prev) return prev;
      const listIds = new Set(prev.lists.map((l) => l.id));
      const dragged = prev.cards.find((c) => c.id === activeId);
      if (!dragged) return prev;

      const overCard = prev.cards.find((c) => c.id === overId);
      const targetListId = listIds.has(overId)
        ? overId
        : overCard?.listId || dragged.listId;

      if (dragged.listId === targetListId && overCard) {
        const listCards = prev.cards.filter((c) => c.listId === targetListId);
        const oldIdx = listCards.findIndex((c) => c.id === activeId);
        const newIdx = listCards.findIndex((c) => c.id === overId);
        if (oldIdx === -1 || newIdx === -1 || oldIdx === newIdx) return prev;
        const reordered = arrayMove(listCards, oldIdx, newIdx);
        const others = prev.cards.filter((c) => c.listId !== targetListId);
        return { ...prev, cards: [...others, ...reordered] };
      }

      if (dragged.listId !== targetListId) {
        const remaining = prev.cards.filter((c) => c.id !== activeId);
        const targetCards = remaining.filter((c) => c.listId === targetListId);
        const insertIndex = overCard
          ? targetCards.findIndex((c) => c.id === overId)
          : targetCards.length;
        const safeIdx = insertIndex === -1 ? targetCards.length : insertIndex;

        const updatedDragged = { ...dragged, listId: targetListId };
        const nextTarget = [
          ...targetCards.slice(0, safeIdx),
          updatedDragged,
          ...targetCards.slice(safeIdx),
        ];
        const otherCards = remaining.filter((c) => c.listId !== targetListId);
        return { ...prev, cards: [...otherCards, ...nextTarget] };
      }

      return prev;
    });
  }

  function handleDragEnd(event) {
    const { active } = event;
    const snapshot = dragSnapshotRef.current || [];
    setActiveCardId(null);

    const activeId = String(active.id);
    const currentData = queryClient.getQueryData(["board", boardId]);
    const currentCard = currentData?.cards.find((c) => c.id === activeId);
    const originalCard = snapshot.find((c) => c.id === activeId);
    if (!currentCard || !originalCard) return;

    const targetListCards = currentData.cards.filter(
      (c) => c.listId === currentCard.listId
    );
    const idx = targetListCards.findIndex((c) => c.id === activeId);
    const prevCard = targetListCards[idx - 1] || null;
    const nextCard = targetListCards[idx + 1] || null;
    const newPosition = calculatePosition(
      prevCard?.position ?? null,
      nextCard?.position ?? null
    );

    queryClient.setQueryData(["board", boardId], (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cards: prev.cards.map((c) =>
          c.id === activeId ? { ...c, position: newPosition } : c
        ),
      };
    });

    moveCardMutation.mutate({
      cardId: activeId,
      listId: currentCard.listId,
      position: newPosition,
      expectedUpdatedAt: originalCard.updatedAt,
    });
  }

  function handleDragCancel() {
    setActiveCardId(null);
    if (dragSnapshotRef.current) {
      queryClient.setQueryData(["board", boardId], (prev) =>
        prev ? { ...prev, cards: dragSnapshotRef.current } : prev
      );
    }
  }

  if (boardQuery.isPending) {
    return <p className="text-[14px] text-muted">Loading board...</p>;
  }

  if (boardQuery.isError) {
    return (
      <div className="space-y-3">
        <p className="text-[14px] text-dan">
          This board could not be loaded or you no longer have access.
        </p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="h-[34px] px-3.5 rounded-ctl bg-acc text-acc-on text-[13px] font-medium cursor-pointer"
        >
          Go back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {isOffline && (
        <div
          role="alert"
          className="mb-3 rounded-card border border-soon/40 bg-soon-bg px-4 py-2.5 flex items-center justify-between gap-3 text-[13px] text-soon"
        >
          <span className="flex items-center gap-2">
            <WifiOff size={15} />
            You are offline. Live updates will resume when you reconnect.
          </span>
          <button
            type="button"
            onClick={retryConnection}
            className="h-[28px] px-2.5 rounded-ctl border border-soon bg-card text-[12.5px] font-medium cursor-pointer"
          >
            Retry now
          </button>
        </div>
      )}

      <BoardHeader
        board={boardData.board}
        cardCount={cards.length}
        listCount={lists.length}
        role={boardData.role}
        ownerName={ownerName}
        presenceUsers={presenceUsers}
        members={workspaceDetails?.members || []}
        availableLabels={boardLabels}
        membersById={membersById}
        currentUserId={currentUser?.id}
        isOffline={isOffline}
        filterOpen={filterOpen}
        onToggleFilter={handleToggleFilter}
        filters={filters}
        filterChips={filterChips}
        matchCount={matchCount}
        onToggleFilterValue={handleToggleFilterValue}
        onClearFilters={handleClearFilters}
        activityOpen={activityOpen}
        onToggleActivity={() => setActivityOpen((prev) => !prev)}
        onOpenLabels={() => setLabelsOpen(true)}
        onUpdateBoard={(payload) => updateBoardMutation.mutate(payload)}
        onDeleteBoard={() => deleteBoardMutation.mutate()}
      />

      <div className="flex-1 flex items-start gap-4 min-h-0">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div
            ref={boardContainerRef}
            onMouseMove={(e) => {
              const el = boardContainerRef.current;
              if (!el) return;
              const rect = el.getBoundingClientRect();
              const x = Math.round(e.clientX - rect.left + el.scrollLeft);
              const y = Math.round(e.clientY - rect.top + el.scrollTop);
              emitCursorMove(x, y);
            }}
            className="overflow-x-auto pb-6 flex-1 min-w-0"
          >
          <div className="relative flex items-start gap-3 min-w-max min-h-full">
            <LiveCursors cursors={cursors} membersById={membersById} />

          {lists.map((list) => (
            <ListColumn
              key={list.id}
              list={list}
              cards={cardsByList.get(list.id) || []}
              membersById={membersById}
              editingByCard={editingByCard}
              settledCardIds={settledCardIds}
              dimmedCardIds={dimmedCardIds}
              canEdit={canEdit}
              isQuickAddOpen={quickAddListId === list.id}
              onOpenQuickAdd={() => setQuickAddListId(list.id)}
              onCloseQuickAdd={() => setQuickAddListId(null)}
              onCreateCard={(payload) => createCardMutation.mutateAsync(payload)}
              isCreatingCard={createCardMutation.isPending}
              onUpdateList={(payload) => updateListMutation.mutateAsync(payload)}
              onOpenCard={(card) =>
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set("card", card.id);
                  return next;
                })
              }
            />
          ))}

          {canEdit && (
            <div className="w-[256px] shrink-0">
              {!addingList ? (
                <button
                  type="button"
                  onClick={() => setAddingList(true)}
                  aria-label="Add list"
                  className="h-[44px] w-[44px] rounded-list border border-dashed border-line text-muted hover:text-ink hover:border-muted flex items-center justify-center cursor-pointer"
                  title="Add list"
                >
                  <Plus size={18} />
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newListTitle.trim()) {
                      createListMutation.mutate({ title: newListTitle.trim() });
                    }
                  }}
                  className="rounded-list bg-col p-2.5 space-y-2 border border-line"
                >
                  <input
                    type="text"
                    autoFocus
                    value={newListTitle}
                    onChange={(e) => setNewListTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setAddingList(false);
                        setNewListTitle("");
                      }
                    }}
                    placeholder="List name"
                    className="w-full h-[34px] rounded-ctl border border-acc bg-card px-2.5 text-[13.5px] text-ink focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={createListMutation.isPending}
                      className="h-[30px] px-3 rounded-ctl bg-acc text-acc-on text-[12.5px] font-medium cursor-pointer"
                    >
                      Add list
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingList(false);
                        setNewListTitle("");
                      }}
                      className="h-[30px] px-2.5 text-[12.5px] text-muted hover:text-ink cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
          </div>
        </div>

        <DragOverlay>
          <CardOverlay card={activeCard} membersById={membersById} />
        </DragOverlay>
      </DndContext>

        {activityOpen && (
          <ActivityDrawer
            boardId={boardId}
            cards={cards}
            onOpenCard={(cardId) =>
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set("card", cardId);
                return next;
              })
            }
          />
        )}
      </div>

      <CardModal
        card={openCard}
        boardId={boardId}
        boardLabels={boardData.board.labels || []}
        lists={lists}
        cards={cards}
        members={workspaceDetails?.members || []}
        role={boardData.role}
        typingUsers={
          openCardId && typingByCard[openCardId]
            ? Object.values(typingByCard[openCardId])
            : []
        }
        highlightCommentId={highlightCommentId}
        onTyping={emitTyping}
        onOpenLabels={() => setLabelsOpen(true)}
        onClose={closeCardModal}
      />

      <LabelsDialog
        isOpen={labelsOpen}
        onClose={() => setLabelsOpen(false)}
        boardId={boardId}
        labels={boardData.board.labels || []}
        role={boardData.role}
      />
    </div>
  );
}