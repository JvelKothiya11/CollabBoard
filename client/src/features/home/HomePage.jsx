import { useEffect } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { getWorkspaceUpNextRequest } from "../../api/boards.api";
import { useAuthStore } from "../../store/authStore";
import { BoardTile } from "./BoardTile";

function getGreeting(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatDateHeading(date) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

function getDueBadge(dueDate) {
  if (!dueDate) {
    return { text: "No date", cls: "bg-col text-muted" };
  }
  const due = new Date(dueDate);
  const diffDays = (due.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  const label = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(due);

  if (diffDays < 0) {
    return { text: label, cls: "bg-dan-bg text-dan" };
  }
  if (diffDays <= 3) {
    return { text: label, cls: "bg-soon-bg text-soon" };
  }
  return { text: label, cls: "bg-col text-muted" };
}

export function HomePage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const { activeWorkspace, boards = [], boardsLoading, openNewBoard } =
    useOutletContext();

  useEffect(() => {
    if (activeWorkspace?.id) {
      queryClient.invalidateQueries({ queryKey: ["boards", activeWorkspace.id] });
    }
  }, [activeWorkspace?.id, queryClient]);

  const upNextQuery = useQuery({
    queryKey: ["up-next", activeWorkspace?.id],
    queryFn: () => getWorkspaceUpNextRequest(activeWorkspace.id),
    enabled: Boolean(activeWorkspace?.id),
  });

  const upNextCards = upNextQuery.data || [];
  const now = new Date();
  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";
  const canCreate = activeWorkspace?.role !== "viewer";

  return (
    <div className="max-w-[1160px] mx-auto">
      <p className="font-mono text-[12px] text-muted">
        {formatDateHeading(now)}
      </p>
      <h1 className="mt-1 font-display text-[34px] sm:text-[40px] leading-[1.1] font-normal">
        {getGreeting(now.getHours())}, {firstName}
      </h1>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        {/* Boards column */}
        <section aria-labelledby="home-boards-heading">
          <h2
            id="home-boards-heading"
            className="font-display text-[22px] leading-[1.2] font-normal"
          >
            Boards
          </h2>

          {boardsLoading ? (
            <div className="mt-4 rounded-list border border-line bg-card p-8 shadow-rest text-[14px] text-muted">
              Loading boards...
            </div>
          ) : boards.length === 0 ? (
            <div className="mt-4 rounded-list border border-line bg-card p-8 shadow-rest space-y-3">
              <p className="text-[14px] text-muted">No boards yet.</p>
              {canCreate && (
                <button
                  type="button"
                  onClick={openNewBoard}
                  className="h-[36px] px-4 rounded-ctl bg-acc text-acc-on text-[13.5px] font-medium hover:opacity-95 cursor-pointer"
                >
                  Create board
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 min-[1680px]:grid-cols-3 gap-5">
              {boards.map((board) => (
                <BoardTile key={board.id} board={board} />
              ))}
            </div>
          )}
        </section>

        {/* Up next for you column */}
        <section aria-labelledby="home-upnext-heading">
          <h2
            id="home-upnext-heading"
            className="font-display text-[22px] leading-[1.2] font-normal"
          >
            Up next for you
          </h2>

          <div className="mt-4 rounded-list border border-line bg-card shadow-rest overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-muted">
                Assigned to you
              </span>
              {upNextCards.length > 0 && (
                <span className="font-mono text-[11px] text-muted">
                  {upNextCards.length}
                </span>
              )}
            </div>

            {upNextQuery.isPending ? (
              <div className="p-4 space-y-2.5">
                <div className="h-10 rounded-ctl bg-col/70 animate-pulse" />
                <div className="h-10 rounded-ctl bg-col/70 animate-pulse" />
              </div>
            ) : upNextCards.length === 0 ? (
              <p className="p-4 text-[13.5px] text-muted">
                Cards assigned to you will appear here, sorted by due date.
              </p>
            ) : (
              <div className="divide-y divide-line/60 max-h-[440px] overflow-y-auto">
                {upNextCards.map((item) => {
                  const due = getDueBadge(item.dueDate);
                  return (
                    <Link
                      key={item.id}
                      to={`/boards/${item.boardId}?card=${item.id}`}
                      className="block px-4 py-3 hover:bg-col/60 transition-colors space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <p className="text-[13.5px] font-medium text-ink leading-[1.35] break-words">
                          {item.title}
                        </p>
                        <span
                          className={`shrink-0 rounded-chip px-2 py-0.5 font-mono text-[11px] inline-flex items-center gap-1 ${due.cls}`}
                        >
                          {item.dueDate && <Clock size={10.5} />}
                          {due.text}
                        </span>
                      </div>
                      <p className="text-[12px] text-muted truncate">
                        {item.boardTitle}
                        {item.listTitle ? ` · ${item.listTitle}` : ""}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
