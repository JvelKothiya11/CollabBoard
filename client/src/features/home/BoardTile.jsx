import { Link } from "react-router-dom";
import { BOARD_COLOR_MAP } from "../../constants/boardColors";
import { formatRelativeTime } from "../../utils/time";

function getBoardMonogram(title) {
  const clean = (title || "").trim();
  if (!clean) return "B";
  const firstWord = clean.split(/[\s:]+/)[0];
  const numMatch = clean.match(/^\w+\s+(\d{1,2})\b/);
  if (numMatch) {
    return `${firstWord[0].toUpperCase()}${numMatch[1]}`;
  }
  return firstWord[0].toUpperCase();
}

const ACTION_VERBS = {
  "board.created": "created this board",
  "board.updated": "updated board",
  "list.created": "added a list",
  "list.updated": "updated a list",
  "card.created": "added a card",
  "card.updated": "updated a card",
  "card.moved": "moved a card",
  "card.deleted": "deleted a card",
  "comment.added": "commented",
};

function formatLastActivity(lastActivity) {
  if (!lastActivity) return "Quiet today";
  const firstName =
    lastActivity.actorName?.trim().split(/\s+/)[0] || "Someone";
  const verb = ACTION_VERBS[lastActivity.action] || "updated";
  const when = formatRelativeTime(lastActivity.createdAt);
  return `${firstName} ${verb} ${when}`;
}

export function BoardTile({ board }) {
  const tone = BOARD_COLOR_MAP[board.color] || BOARD_COLOR_MAP.blue;
  const cardCount = board.cardCount ?? 0;
  const doneCount = board.doneCount ?? 0;
  const segments = board.segments || [];
  const hasDoneSegment = segments.some((s) => s.isDone);

  return (
    <Link
      to={`/boards/${board.id}`}
      className="group block rounded-list border border-line bg-card shadow-rest overflow-hidden transition-shadow hover:shadow-lift"
    >
      <div className={`h-[88px] px-5 pt-4 ${tone.bandBg}`}>
        <span
          className={`font-display text-[28px] leading-none font-normal ${tone.bandText}`}
        >
          {getBoardMonogram(board.title)}
        </span>
      </div>

      <div className="p-4 space-y-2.5">
        <div>
          <h3 className="text-[15.5px] font-semibold text-ink truncate group-hover:text-acc transition-colors">
            {board.title}
          </h3>
          <p className="mt-0.5 text-[12.5px] text-muted">
            {cardCount === 0
              ? "No cards yet"
              : hasDoneSegment
                ? `${cardCount} ${cardCount === 1 ? "card" : "cards"}, ${doneCount} of ${cardCount} done`
                : `${cardCount} ${cardCount === 1 ? "card" : "cards"}`}
          </p>
        </div>

        {segments.length > 0 && (
          <div
            aria-hidden="true"
            className="h-[5px] w-full rounded-full overflow-hidden flex gap-[2px] bg-col/70"
          >
            {segments.map((seg) => (
              <div
                key={seg.id}
                title={`${seg.title}: ${seg.count}`}
                style={{ flexGrow: Math.max(seg.count, 0.25) }}
                className={
                  seg.count === 0
                    ? "bg-col"
                    : seg.isDone
                      ? "bg-acc"
                      : "bg-muted/35"
                }
              />
            ))}
          </div>
        )}

        <p className="font-mono text-[11.5px] text-muted truncate">
          {formatLastActivity(board.lastActivity)}
        </p>
      </div>
    </Link>
  );
}
