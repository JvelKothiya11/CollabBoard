import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getSocket } from "../api/socket";
import { useAuthStore } from "../store/authStore";
import { useToastStore } from "../store/toastStore";

export function useBoardSocket({
  boardId,
  openCardId,
  onCardDeleted,
  onBoardArchived,
}) {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const addToast = useToastStore((s) => s.addToast);

  const [presenceUsers, setPresenceUsers] = useState([]);
  const [cursors, setCursors] = useState({});
  const [editingByCard, setEditingByCard] = useState({});
  const [settledCardIds, setSettledCardIds] = useState({});
  const [isOffline, setIsOffline] = useState(false);

  const settleTimersRef = useRef(new Map());
  const offlineTimerRef = useRef(null);
  const lastCursorSentRef = useRef(0);
  const openCardIdRef = useRef(openCardId);
  const onCardDeletedRef = useRef(onCardDeleted);
  const onBoardArchivedRef = useRef(onBoardArchived);

  useEffect(() => {
    openCardIdRef.current = openCardId;
    onCardDeletedRef.current = onCardDeleted;
    onBoardArchivedRef.current = onBoardArchived;
  }, [openCardId, onCardDeleted, onBoardArchived]);

  const markCardSettled = useCallback((cardId) => {
    const id = String(cardId);
    const existing = settleTimersRef.current.get(id);
    if (existing) clearTimeout(existing);

    setSettledCardIds((prev) => ({ ...prev, [id]: true }));
    const timer = setTimeout(() => {
      setSettledCardIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      settleTimersRef.current.delete(id);
    }, 950);

    settleTimersRef.current.set(id, timer);
  }, []);

  useEffect(() => {
    if (!boardId || !accessToken) return;

    const socket = getSocket();
    if (!socket) return;

    function joinBoard() {
      socket.emit("board:join", { boardId }, (ack) => {
        if (ack?.ok && Array.isArray(ack.users)) {
          setPresenceUsers(ack.users);
        }
      });
    }

    function handleConnect() {
      if (offlineTimerRef.current) {
        clearTimeout(offlineTimerRef.current);
        offlineTimerRef.current = null;
      }
      setIsOffline(false);
      joinBoard();
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    }

    function handleDisconnect() {
      if (!offlineTimerRef.current) {
        offlineTimerRef.current = setTimeout(() => {
          setIsOffline(true);
        }, 3000);
      }
    }

    function isSelfTab(payload) {
      return payload?.senderSocketId && payload.senderSocketId === socket.id;
    }

    function handlePresenceUpdate(payload) {
      if (payload?.boardId !== String(boardId)) return;
      setPresenceUsers(payload.users || []);
    }

    function handleCursorUpdate(payload) {
      if (payload?.boardId !== String(boardId)) return;
      if (payload.userId === String(currentUser?.id)) return;
      setCursors((prev) => ({
        ...prev,
        [payload.userId]: { ...payload, lastSeen: Date.now() },
      }));
    }

    function handleCardEditing(payload) {
      if (payload?.boardId !== String(boardId)) return;
      if (payload.userId === String(currentUser?.id)) return;
      setEditingByCard((prev) => {
        const next = { ...prev };
        if (payload.isEditing) {
          next[payload.cardId] = {
            userId: payload.userId,
            name: payload.name,
          };
        } else {
          delete next[payload.cardId];
        }
        return next;
      });
    }

    function handleCardCreated(payload) {
      if (payload?.boardId !== String(boardId) || !payload.card) return;
      if (isSelfTab(payload)) return;

      queryClient.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        if (prev.cards.some((c) => c.id === payload.card.id)) return prev;
        return {
          ...prev,
          cards: [...prev.cards, payload.card].sort(
            (a, b) => a.position - b.position
          ),
        };
      });
      markCardSettled(payload.card.id);
    }

    function handleCardUpdated(payload) {
      if (payload?.boardId !== String(boardId) || !payload.card) return;
      if (isSelfTab(payload)) return;

      queryClient.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        if (payload.card.archived) {
          return {
            ...prev,
            cards: prev.cards.filter((c) => c.id !== payload.card.id),
          };
        }
        return {
          ...prev,
          cards: prev.cards.map((c) =>
            c.id === payload.card.id ? payload.card : c
          ),
        };
      });
      if (!payload.card.archived) {
        markCardSettled(payload.card.id);
      }
    }

    function handleCardMoved(payload) {
      if (payload?.boardId !== String(boardId) || !payload.card) return;
      if (isSelfTab(payload)) return;

      if (payload.rebalanced) {
        queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      } else {
        queryClient.setQueryData(["board", boardId], (prev) => {
          if (!prev) return prev;
          const exists = prev.cards.some((c) => c.id === payload.card.id);
          const nextCards = exists
            ? prev.cards.map((c) =>
                c.id === payload.card.id ? payload.card : c
              )
            : [...prev.cards, payload.card];
          return {
            ...prev,
            cards: [...nextCards].sort((a, b) => a.position - b.position),
          };
        });
      }
      markCardSettled(payload.card.id);
    }

    function handleCardDeleted(payload) {
      if (payload?.boardId !== String(boardId) || !payload.cardId) return;
      if (isSelfTab(payload)) return;

      queryClient.setQueryData(["board", boardId], (prev) =>
        prev
          ? {
              ...prev,
              cards: prev.cards.filter((c) => c.id !== payload.cardId),
            }
          : prev
      );

      if (openCardIdRef.current === payload.cardId) {
        onCardDeletedRef.current?.();
        addToast({ message: "This card was deleted" });
      }
    }

    function handleListCreated(payload) {
      if (payload?.boardId !== String(boardId) || !payload.list) return;
      if (isSelfTab(payload)) return;

      queryClient.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        if (prev.lists.some((l) => l.id === payload.list.id)) return prev;
        return {
          ...prev,
          lists: [...prev.lists, payload.list].sort(
            (a, b) => a.position - b.position
          ),
        };
      });
    }

    function handleListUpdated(payload) {
      if (payload?.boardId !== String(boardId) || !payload.list) return;
      if (isSelfTab(payload)) return;

      queryClient.setQueryData(["board", boardId], (prev) => {
        if (!prev) return prev;
        if (payload.list.archived) {
          return {
            ...prev,
            lists: prev.lists.filter((l) => l.id !== payload.list.id),
          };
        }
        return {
          ...prev,
          lists: prev.lists
            .map((l) => (l.id === payload.list.id ? payload.list : l))
            .sort((a, b) => a.position - b.position),
        };
      });
    }

    function handleBoardUpdated(payload) {
      if (payload?.boardId !== String(boardId) || !payload.board) return;
      if (isSelfTab(payload)) return;

      if (payload.board.archived) {
        onBoardArchivedRef.current?.(payload.board);
        return;
      }

      queryClient.setQueryData(["board", boardId], (prev) =>
        prev ? { ...prev, board: payload.board } : prev
      );
    }

    if (socket.connected) {
      joinBoard();
    }

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("presence:update", handlePresenceUpdate);
    socket.on("cursor:update", handleCursorUpdate);
    socket.on("card:editing", handleCardEditing);
    socket.on("card:created", handleCardCreated);
    socket.on("card:updated", handleCardUpdated);
    socket.on("card:moved", handleCardMoved);
    socket.on("card:deleted", handleCardDeleted);
    socket.on("list:created", handleListCreated);
    socket.on("list:updated", handleListUpdated);
    socket.on("board:updated", handleBoardUpdated);

    const pruneInterval = setInterval(() => {
      const cutoff = Date.now() - 5000;
      setCursors((prev) => {
        const entries = Object.entries(prev).filter(
          ([, c]) => c.lastSeen >= cutoff
        );
        return entries.length === Object.keys(prev).length
          ? prev
          : Object.fromEntries(entries);
      });
    }, 2000);

    const timersMap = settleTimersRef.current;

    return () => {
      clearInterval(pruneInterval);
      if (offlineTimerRef.current) {
        clearTimeout(offlineTimerRef.current);
        offlineTimerRef.current = null;
      }
      for (const timer of timersMap.values()) {
        clearTimeout(timer);
      }
      timersMap.clear();

      socket.emit("board:leave", { boardId });
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("presence:update", handlePresenceUpdate);
      socket.off("cursor:update", handleCursorUpdate);
      socket.off("card:editing", handleCardEditing);
      socket.off("card:created", handleCardCreated);
      socket.off("card:updated", handleCardUpdated);
      socket.off("card:moved", handleCardMoved);
      socket.off("card:deleted", handleCardDeleted);
      socket.off("list:created", handleListCreated);
      socket.off("list:updated", handleListUpdated);
      socket.off("board:updated", handleBoardUpdated);
    };
  }, [boardId, accessToken, currentUser?.id, queryClient, markCardSettled, addToast]);

  // Broadcast when this user opens/closes a card modal for editing
  useEffect(() => {
    if (!boardId || !openCardId) return;
    const socket = getSocket();
    if (!socket?.connected) return;

    socket.emit("card:editing", { boardId, cardId: openCardId, isEditing: true });
    return () => {
      socket.emit("card:editing", {
        boardId,
        cardId: openCardId,
        isEditing: false,
      });
    };
  }, [boardId, openCardId]);

  const emitCursorMove = useCallback(
    (x, y) => {
      const now = Date.now();
      if (now - lastCursorSentRef.current < 50) return;
      lastCursorSentRef.current = now;

      const socket = getSocket();
      if (socket?.connected) {
        socket.emit("cursor:move", { boardId, x, y });
      }
    },
    [boardId]
  );

  const retryConnection = useCallback(() => {
    const socket = getSocket();
    socket?.connect();
  }, []);

  return {
    presenceUsers,
    cursors,
    editingByCard,
    settledCardIds,
    isOffline,
    emitCursorMove,
    retryConnection,
  };
}
