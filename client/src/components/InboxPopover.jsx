import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import {
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
} from "../api/notifications.api";
import { useWorkspaceStore } from "../store/workspaceStore";
import { formatRelativeTime } from "../utils/time";

const AVATAR_TONES = [
  "bg-label-design-bg text-label-design",
  "bg-label-backend-bg text-label-backend",
  "bg-label-bug-bg text-label-bug",
  "bg-label-research-bg text-label-research",
  "bg-label-infra-bg text-label-infra",
];

function renderNotificationText(item) {
  const actorName = item.actor?.name || "Someone";
  const meta = item.meta || {};

  switch (item.type) {
    case "mention":
      return (
        <>
          <strong className="font-semibold text-ink">{actorName}</strong>{" "}
          mentioned you on{" "}
          <span className="font-medium text-ink">
            {meta.cardTitle || "a card"}
          </span>
        </>
      );
    case "assigned":
      return (
        <>
          <strong className="font-semibold text-ink">{actorName}</strong>{" "}
          assigned you to{" "}
          <span className="font-medium text-ink">
            {meta.cardTitle || "a card"}
          </span>
        </>
      );
    case "reply":
      return (
        <>
          <strong className="font-semibold text-ink">{actorName}</strong>{" "}
          replied to your comment on{" "}
          <span className="font-medium text-ink">
            {meta.cardTitle || "a card"}
          </span>
        </>
      );
    case "invite":
      return (
        <>
          <strong className="font-semibold text-ink">{actorName}</strong>{" "}
          added you to{" "}
          <span className="font-medium text-ink">
            {meta.workspaceName || "a workspace"}
          </span>
        </>
      );
    default:
      return (
        <>
          <strong className="font-semibold text-ink">{actorName}</strong> sent
          an update
        </>
      );
  }
}

export function InboxPopover({
  notifications = [],
  unreadCount = 0,
  isLoading = false,
  onClose,
}) {
  const [tab, setTab] = useState("unread");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);

  const markOneMutation = useMutation({
    mutationFn: (id) => markNotificationReadRequest(id),
    onSuccess: (data) => {
      queryClient.setQueryData(["notifications"], (prev) => {
        if (!prev) return prev;
        return {
          notifications: prev.notifications.map((n) =>
            n.id === data.notification.id ? data.notification : n
          ),
          unreadCount: data.unreadCount,
        };
      });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsReadRequest,
    onSuccess: () => {
      const nowIso = new Date().toISOString();
      queryClient.setQueryData(["notifications"], (prev) => {
        if (!prev) return prev;
        return {
          notifications: prev.notifications.map((n) => ({
            ...n,
            readAt: n.readAt || nowIso,
          })),
          unreadCount: 0,
        };
      });
    },
  });

  const visibleItems =
    tab === "unread"
      ? notifications.filter((n) => !n.readAt)
      : notifications;

  function handleItemClick(item) {
    if (!item.readAt) {
      markOneMutation.mutate(item.id);
    }

    if (item.workspaceId) {
      setActiveWorkspaceId(String(item.workspaceId));
    }

    onClose();

    if (item.boardId && item.cardId) {
      const params = new URLSearchParams();
      params.set("card", String(item.cardId));
      if (item.commentId) {
        params.set("comment", String(item.commentId));
      }
      navigate(`/boards/${item.boardId}?${params.toString()}`);
      return;
    }

    if (item.boardId) {
      navigate(`/boards/${item.boardId}`);
      return;
    }

    navigate("/");
  }

  return (
    <div
      role="dialog"
      aria-label="Inbox notifications"
      className="w-[min(420px,calc(100vw-24px))] rounded-modal border border-line bg-card shadow-lift overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 pt-3.5 pb-2.5 border-b border-line flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-[14.5px] font-semibold text-ink">Inbox</h2>
          {unreadCount > 0 && (
            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-chip bg-acc-soft text-acc">
              {unreadCount}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={unreadCount === 0 || markAllMutation.isPending}
          onClick={() => markAllMutation.mutate()}
          className="text-[12px] font-medium text-acc hover:underline disabled:text-muted disabled:no-underline disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
        >
          <CheckCheck size={13} />
          Mark all read
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Filter notifications"
        className="px-4 py-2 border-b border-line/70 bg-rail/40 flex items-center gap-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "unread"}
          onClick={() => setTab("unread")}
          className={`h-[26px] px-2.5 rounded-chip text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
            tab === "unread"
              ? "bg-card border border-line text-ink shadow-rest"
              : "text-muted hover:text-ink"
          }`}
        >
          Unread{" "}
          <span className="font-mono text-[10.5px] text-muted">
            {unreadCount}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "all"}
          onClick={() => setTab("all")}
          className={`h-[26px] px-2.5 rounded-chip text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
            tab === "all"
              ? "bg-card border border-line text-ink shadow-rest"
              : "text-muted hover:text-ink"
          }`}
        >
          All{" "}
          <span className="font-mono text-[10.5px] text-muted">
            {notifications.length}
          </span>
        </button>
      </div>

      {/* Rows */}
      <div className="max-h-[400px] overflow-y-auto divide-y divide-line/60">
        {isLoading ? (
          <div className="p-4 space-y-3">
            <div className="h-12 rounded-ctl bg-col/70 animate-pulse" />
            <div className="h-12 rounded-ctl bg-col/70 animate-pulse" />
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="py-10 px-6 text-center space-y-1.5">
            <Bell size={20} className="mx-auto text-muted/60" />
            <p className="text-[13.5px] font-medium text-ink">
              {tab === "unread" ? "All caught up" : "No notifications yet"}
            </p>
            <p className="text-[12px] text-muted">
              Mentions, card assignments, replies, and workspace invites land
              here.
            </p>
          </div>
        ) : (
          visibleItems.map((item) => {
            const isUnread = !item.readAt;
            const actorId = String(item.actor?.id || item.actorId || "");
            const toneIdx =
              actorId
                .split("")
                .reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
              AVATAR_TONES.length;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleItemClick(item)}
                className={`w-full px-4 py-3 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                  isUnread
                    ? "bg-acc-soft/45 hover:bg-acc-soft/75"
                    : "hover:bg-col/70"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full shrink-0 mt-0.5 flex items-center justify-center text-[11px] font-semibold ${AVATAR_TONES[toneIdx]}`}
                >
                  {(item.actor?.name?.[0] || "?").toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-[13px] text-ink/90 leading-[1.4] break-words">
                    {renderNotificationText(item)}
                  </p>

                  {item.meta?.preview && (
                    <p className="mt-1 text-[12px] text-muted border-l-2 border-line pl-2 line-clamp-2">
                      {item.meta.preview}
                    </p>
                  )}

                  <span className="block mt-1 font-mono text-[10.5px] text-muted">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>

                {isUnread && (
                  <span
                    aria-label="Unread"
                    className="w-2 h-2 rounded-full bg-acc shrink-0 mt-2"
                  />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
