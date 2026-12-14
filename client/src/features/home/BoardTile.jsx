import { Link } from "react-router-dom";
import { BOARD_COLOR_MAP } from "../../constants/boardColors";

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

export function BoardTile({ board }) {
  const tone = BOARD_COLOR_MAP[board.color] || BOARD_COLOR_MAP.blue;
  const updatedText = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(new Date(board.updatedAt || board.createdAt));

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

      <div className="p-4 space-y-2">
        <h3 className="text-[15.5px] font-semibold text-ink truncate group-hover:text-acc transition-colors">
          {board.title}
        </h3>
        <p className="font-mono text-[11.5px] text-muted">
          Updated {updatedText}
        </p>
      </div>
    </Link>
  );
}