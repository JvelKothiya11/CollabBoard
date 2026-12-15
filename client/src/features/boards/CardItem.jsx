import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Clock, ListChecks, MessageSquare } from "lucide-react";

const LABEL_CLASSES = {
  design: "bg-label-design-bg text-label-design",
  backend: "bg-label-backend-bg text-label-backend",
  bug: "bg-label-bug-bg text-label-bug",
  research: "bg-label-research-bg text-label-research",
  infra: "bg-label-infra-bg text-label-infra",
};

const AVATAR_TONES = [
  "bg-label-design-bg text-label-design",
  "bg-label-backend-bg text-label-backend",
  "bg-label-bug-bg text-label-bug",
  "bg-label-research-bg text-label-research",
  "bg-label-infra-bg text-label-infra",
];

function getDueStyle(dueDate) {
  if (!dueDate) return null;
  const due = new Date(dueDate);
  const diffDays = (due.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  const label = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(due);

  if (diffDays < 0) {
    return { label, tone: "bg-dan-bg text-dan px-1.5 py-0.5 rounded-chip" };
  }
  if (diffDays <= 3) {
    return { label, tone: "bg-soon-bg text-soon px-1.5 py-0.5 rounded-chip" };
  }
  return { label, tone: "text-muted" };
}

function CardSurface({
  card,
  membersById,
  editingBy,
  isSettled = false,
  isOverlay = false,
  onOpen,
  attributes,
  listeners,
}) {
  const due = getDueStyle(card.dueDate);
  const totalCheck = card.checklist?.length || 0;
  const doneCheck = card.checklist?.filter((c) => c.done).length || 0;
  const commentCount = card.commentCount || 0;
  const assignees = (card.assignees || [])
    .map((id) => membersById.get(String(id)))
    .filter(Boolean);

  const hasMeta =
    Boolean(due) ||
    totalCheck > 0 ||
    commentCount > 0 ||
    assignees.length > 0;

  return (
    <div
      {...attributes}
      {...listeners}
      onClick={() => {
        if (!isOverlay && onOpen) onOpen(card);
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (!isOverlay && onOpen && e.key === "Enter") {
          e.preventDefault();
          onOpen(card);
        }
      }}
      className={`rounded-card bg-card p-3 border text-left select-none transition-all duration-300 ${
        isOverlay
          ? "border-acc shadow-lift -rotate-[2.2deg] cursor-grabbing"
          : isSettled
            ? "border-acc ring-[3px] ring-acc/35 shadow-rest cursor-pointer touch-none"
            : "border-[var(--cl)] shadow-rest hover:border-line cursor-pointer touch-none"
      }`}
    >
      {card.labels?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {card.labels.map((lbl, idx) => (
            <span
              key={`${lbl.name}-${idx}`}
              className={`rounded-chip px-2 py-0.5 text-[11px] font-medium ${
                LABEL_CLASSES[lbl.color] || LABEL_CLASSES.backend
              }`}
            >
              {lbl.name}
            </span>
          ))}
        </div>
      )}

      <p className="text-[13.5px] font-medium text-ink leading-[1.35] break-words">
        {card.title}
      </p>

      {editingBy && (
        <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-acc">
          <span className="w-1.5 h-1.5 rounded-full bg-acc" />
          {editingBy.name.split(/\s+/)[0]} is editing
        </p>
      )}

      {hasMeta && (
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-[11px]">
            {due && (
              <span className={`inline-flex items-center gap-1 ${due.tone}`}>
                <Clock size={11} />
                {due.label}
              </span>
            )}
            {totalCheck > 0 && (
              <span className="inline-flex items-center gap-1 text-muted">
                <ListChecks size={12} />
                {doneCheck}/{totalCheck}
              </span>
            )}
            {commentCount > 0 && (
              <span className="inline-flex items-center gap-1 text-muted">
                <MessageSquare size={11.5} />
                {commentCount}
              </span>
            )}
          </div>

          {assignees.length > 0 && (
            <div className="flex items-center -space-x-1.5 ml-auto">
              {assignees.slice(0, 3).map((person) => (
                <span
                  key={person.id}
                  title={person.name}
                  className={`w-5 h-5 rounded-full border border-card text-[10px] font-semibold flex items-center justify-center ${
                    AVATAR_TONES[person.colorIndex % AVATAR_TONES.length]
                  }`}
                >
                  {(person.name?.[0] || "?").toUpperCase()}
                </span>
              ))}
              {assignees.length > 3 && (
                <span className="w-5 h-5 rounded-full border border-card bg-col text-muted font-mono text-[9.5px] flex items-center justify-center">
                  +{assignees.length - 3}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function CardItem({
  card,
  membersById,
  editingBy,
  isSettled = false,
  canEdit,
  onOpen,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    disabled: !canEdit,
    data: { type: "card", card },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="h-[68px] rounded-card border-2 border-dashed border-acc/50 bg-acc-soft/20"
      />
    );
  }

  return (
    <div ref={setNodeRef} style={style}>
      <CardSurface
        card={card}
        membersById={membersById}
        editingBy={editingBy}
        isSettled={isSettled}
        onOpen={onOpen}
        attributes={canEdit ? attributes : {}}
        listeners={canEdit ? listeners : {}}
      />
    </div>
  );
}

export function CardOverlay({ card, membersById }) {
  if (!card) return null;
  return <CardSurface card={card} membersById={membersById} isOverlay />;
}