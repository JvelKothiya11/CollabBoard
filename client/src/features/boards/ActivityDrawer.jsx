import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { listBoardActivityRequest } from "../../api/boards.api";
import { formatRelativeTime } from "../../utils/time";

const AVATAR_TONES = [
  "bg-label-design-bg text-label-design",
  "bg-label-backend-bg text-label-backend",
  "bg-label-bug-bg text-label-bug",
  "bg-label-research-bg text-label-research",
  "bg-label-infra-bg text-label-infra",
];

function CardLink({ cardId, title, exists, onOpenCard }) {
  const label = title || "a card";
  if (!exists || !cardId) {
    return <span className="font-medium text-ink">{`“${label}”`}</span>;
  }
  return (
    <button
      type="button"
      onClick={() => onOpenCard(cardId)}
      className="font-medium text-ink underline decoration-acc decoration-1.5 underline-offset-2 hover:text-acc text-left cursor-pointer"
    >
      {label}
    </button>
  );
}

function renderActivityBody(activity, existingCardIds, onOpenCard) {
  const meta = activity.meta || {};
  const cardExists = activity.cardId
    ? existingCardIds.has(String(activity.cardId))
    : false;
  const cardEl = (
    <CardLink
      cardId={activity.cardId}
      title={meta.cardTitle}
      exists={cardExists}
      onOpenCard={onOpenCard}
    />
  );

  switch (activity.action) {
    case "board.created":
      return (
        <>
          created board{" "}
          <span className="font-medium text-ink">
            {`“${meta.boardTitle || "Board"}”`}
          </span>
        </>
      );
    case "board.updated":
      return meta.archived
        ? "archived this board"
        : `updated board “${meta.boardTitle || "Board"}”`;
    case "list.created":
      return (
        <>
          added list{" "}
          <span className="font-medium text-ink">{`“${meta.listTitle}”`}</span>
        </>
      );
    case "list.updated":
      return meta.archived ? (
        <>
          archived list{" "}
          <span className="font-medium text-ink">{`“${meta.listTitle}”`}</span>
        </>
      ) : (
        <>
          updated list{" "}
          <span className="font-medium text-ink">{`“${meta.listTitle}”`}</span>
        </>
      );
    case "card.created":
      return (
        <>
          added {cardEl} to{" "}
          <span className="font-medium text-ink">{meta.listTitle}</span>
        </>
      );
    case "card.updated":
      return meta.archived ? (
        <>archived {cardEl}</>
      ) : (
        <>updated {cardEl}</>
      );
    case "card.moved":
      return (
        <>
          moved {cardEl} from{" "}
          <span className="font-medium text-ink">{meta.fromListTitle}</span> to{" "}
          <span className="font-medium text-ink">{meta.toListTitle}</span>
        </>
      );
    case "card.deleted":
      return (
        <>
          deleted card{" "}
          <span className="font-medium text-ink">{`“${meta.cardTitle}”`}</span>
        </>
      );
    case "comment.added":
      return (
        <>
          {meta.isReply ? "replied on " : "commented on "}
          {cardEl}
          {meta.preview && (
            <span className="block mt-1 text-[12px] text-muted border-l-2 border-line pl-2 line-clamp-2">
              {meta.preview}
            </span>
          )}
        </>
      );
    default:
      return "updated the board";
  }
}

export function ActivityDrawer({ boardId, cards = [], onOpenCard }) {
  const existingCardIds = useMemo(
    () => new Set(cards.map((c) => String(c.id))),
    [cards]
  );

  const activityQuery = useInfiniteQuery({
    queryKey: ["activity", boardId],
    initialPageParam: null,
    queryFn: ({ pageParam }) =>
      listBoardActivityRequest({ boardId, limit: 25, before: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage?.hasMore ? lastPage.nextCursor : undefined,
    enabled: Boolean(boardId),
  });

  const activities = useMemo(
    () => activityQuery.data?.pages.flatMap((p) => p.activities) || [],
    [activityQuery.data]
  );

  return (
    <aside
      aria-label="Board activity"
      className="fixed right-3 top-[132px] bottom-4 z-30 lg:static lg:z-auto w-[320px] sm:w-[340px] shrink-0 rounded-card border border-line bg-card/95 shadow-lift lg:shadow-rest flex flex-col lg:max-h-[calc(100vh-190px)]"
    >
      <div className="px-4 py-3 border-b border-line flex items-baseline justify-between">
        <h2 className="text-[14px] font-semibold text-ink">Activity</h2>
        <span className="text-[11.5px] text-muted">Newest first</span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
        {activityQuery.isLoading ? (
          <div className="space-y-3">
            <div className="h-10 rounded-ctl bg-col/70 animate-pulse" />
            <div className="h-10 rounded-ctl bg-col/70 animate-pulse" />
            <div className="h-10 rounded-ctl bg-col/70 animate-pulse" />
          </div>
        ) : activities.length === 0 ? (
          <p className="text-[13px] text-muted">No activity recorded yet.</p>
        ) : (
          activities.map((activity) => {
            const actorId = String(activity.actor?.id || activity.actorId || "");
            const toneIndex =
              actorId
                .split("")
                .reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
              AVATAR_TONES.length;

            return (
              <div key={activity.id} className="flex items-start gap-2.5">
                <div
                  className={`w-6 h-6 rounded-full shrink-0 mt-0.5 flex items-center justify-center text-[10.5px] font-semibold ${AVATAR_TONES[toneIndex]}`}
                >
                  {(activity.actor?.name?.[0] || "?").toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] text-ink/90 leading-[1.4] break-words">
                    <span className="font-semibold text-ink">
                      {activity.actor?.name || "Member"}
                    </span>{" "}
                    {renderActivityBody(activity, existingCardIds, onOpenCard)}
                  </p>
                  <span className="block mt-0.5 font-mono text-[10.5px] text-muted">
                    {formatRelativeTime(activity.createdAt)}
                  </span>
                </div>
              </div>
            );
          })
        )}

        {activityQuery.hasNextPage && (
          <button
            type="button"
            disabled={activityQuery.isFetchingNextPage}
            onClick={() => activityQuery.fetchNextPage()}
            className="w-full h-[32px] rounded-ctl border border-line bg-canvas text-[12px] font-medium text-ink hover:bg-col disabled:opacity-50 cursor-pointer"
          >
            {activityQuery.isFetchingNextPage
              ? "Loading..."
              : "Load older activity"}
          </button>
        )}
      </div>
    </aside>
  );
}
