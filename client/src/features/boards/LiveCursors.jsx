const CURSOR_TONES = [
  { bg: "bg-label-design-bg", text: "text-label-design" },
  { bg: "bg-label-backend-bg", text: "text-label-backend" },
  { bg: "bg-label-bug-bg", text: "text-label-bug" },
  { bg: "bg-label-research-bg", text: "text-label-research" },
  { bg: "bg-label-infra-bg", text: "text-label-infra" },
];

export function LiveCursors({ cursors = {}, membersById }) {
  const list = Object.values(cursors);
  if (list.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
    >
      {list.map((cursor, idx) => {
        const memberInfo = membersById?.get(String(cursor.userId));
        const tone =
          CURSOR_TONES[(memberInfo ? memberInfo.colorIndex : idx) % CURSOR_TONES.length];

        return (
          <div
            key={cursor.userId}
            className="absolute top-0 left-0 transition-transform duration-75"
            style={{
              transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              className={tone.text}
            >
              <path
                d="M2 1.5L13.5 7.5L7.8 9.2L5.5 14.5L2 1.5Z"
                fill="currentColor"
                stroke="var(--card)"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className={`ml-2 -mt-1 inline-block rounded-chip px-2 py-0.5 text-[11px] font-semibold shadow-rest ${tone.bg} ${tone.text}`}
            >
              {cursor.name.split(/\s+/)[0]}
            </span>
          </div>
        );
      })}
    </div>
  );
}
