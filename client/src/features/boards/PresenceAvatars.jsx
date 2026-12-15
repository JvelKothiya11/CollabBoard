const AVATAR_TONES = [
  "bg-label-design-bg text-label-design",
  "bg-label-backend-bg text-label-backend",
  "bg-label-bug-bg text-label-bug",
  "bg-label-research-bg text-label-research",
  "bg-label-infra-bg text-label-infra",
];

export function PresenceAvatars({ users = [], membersById }) {
  if (users.length === 0) return null;

  const visible = users.slice(0, 4);
  const overflow = users.length - visible.length;

  return (
    <div
      className="flex items-center -space-x-1.5 mr-1"
      aria-label={`${users.length} active on this board`}
    >
      {visible.map((u, idx) => {
        const memberInfo = membersById?.get(String(u.id));
        const colorIdx = memberInfo ? memberInfo.colorIndex : idx;
        const initial = (u.name?.[0] || "?").toUpperCase();
        return (
          <span
            key={u.id}
            title={`${u.name} (here now)`}
            className={`w-7 h-7 rounded-full ring-2 ring-acc border border-card text-[11.5px] font-semibold flex items-center justify-center ${
              AVATAR_TONES[colorIdx % AVATAR_TONES.length]
            }`}
          >
            {initial}
          </span>
        );
      })}
      {overflow > 0 && (
        <span className="w-7 h-7 rounded-full ring-2 ring-acc border border-card bg-col text-muted font-mono text-[10.5px] flex items-center justify-center">
          +{overflow}
        </span>
      )}
    </div>
  );
}
