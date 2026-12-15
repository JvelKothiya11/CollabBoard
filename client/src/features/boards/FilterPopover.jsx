import { Check } from "lucide-react";
import { DEFAULT_LABELS, LABEL_STYLE_MAP } from "../../constants/labelColors";
import { DUE_FILTERS, hasActiveFilters } from "../../utils/cardFilter";

export function FilterPopover({
  filters,
  members = [],
  availableLabels = DEFAULT_LABELS,
  currentUserId,
  matchCount,
  totalCount,
  onToggleFilter,
  onClearFilters,
}) {
  const active = hasActiveFilters(filters);

  return (
    <div
      role="dialog"
      aria-label="Filter cards"
      className="w-[292px] rounded-card border border-line bg-card p-3.5 shadow-lift space-y-4 text-[13px]"
    >
      {/* Assignee */}
      <div className="space-y-1.5">
        <span className="block text-[11.5px] font-semibold text-muted">
          Assignee
        </span>
        <div className="space-y-0.5 max-h-[152px] overflow-y-auto">
          {currentUserId && (
            <button
              type="button"
              onClick={() => onToggleFilter("assignee", "me")}
              className={`w-full px-2 py-1.5 rounded-ctl flex items-center justify-between text-left cursor-pointer ${
                filters.assignee.includes("me")
                  ? "bg-acc-soft text-acc font-medium"
                  : "text-ink hover:bg-col"
              }`}
            >
              <span>Assigned to me</span>
              {filters.assignee.includes("me") && <Check size={13} />}
            </button>
          )}

          {members
            .filter((m) => String(m.id) !== String(currentUserId))
            .map((member) => {
              const id = String(member.id);
              const selected = filters.assignee.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onToggleFilter("assignee", id)}
                  className={`w-full px-2 py-1.5 rounded-ctl flex items-center justify-between text-left cursor-pointer ${
                    selected
                      ? "bg-acc-soft text-acc font-medium"
                      : "text-ink hover:bg-col"
                  }`}
                >
                  <span className="truncate">{member.name}</span>
                  {selected && <Check size={13} />}
                </button>
              );
            })}

          <button
            type="button"
            onClick={() => onToggleFilter("assignee", "unassigned")}
            className={`w-full px-2 py-1.5 rounded-ctl flex items-center justify-between text-left cursor-pointer ${
              filters.assignee.includes("unassigned")
                ? "bg-acc-soft text-acc font-medium"
                : "text-ink hover:bg-col"
            }`}
          >
            <span>Unassigned</span>
            {filters.assignee.includes("unassigned") && <Check size={13} />}
          </button>
        </div>
      </div>

      {/* Label */}
      <div className="space-y-1.5">
        <span className="block text-[11.5px] font-semibold text-muted">
          Label
        </span>
        <div className="flex flex-wrap gap-1.5 max-h-[120px] overflow-y-auto">
          {availableLabels.map((lbl) => {
            const key = lbl.name.toLowerCase();
            const selected = filters.label.some(
              (v) => v.toLowerCase() === key
            );
            return (
              <button
                key={`${lbl.name}-${lbl.color}`}
                type="button"
                onClick={() => onToggleFilter("label", key)}
                className={`rounded-chip px-2.5 py-1 text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer transition-all ${
                  LABEL_STYLE_MAP[lbl.color] || LABEL_STYLE_MAP.backend
                } ${
                  selected
                    ? "ring-2 ring-acc ring-offset-1 ring-offset-card"
                    : "opacity-85 hover:opacity-100"
                }`}
              >
                {lbl.name}
                {selected && <Check size={11} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Due */}
      <div className="space-y-1.5">
        <span className="block text-[11.5px] font-semibold text-muted">
          Due
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {DUE_FILTERS.map((bucket) => {
            const selected = filters.due.includes(bucket.id);
            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => onToggleFilter("due", bucket.id)}
                className={`h-[30px] px-2 rounded-ctl border text-[12px] font-medium cursor-pointer ${
                  selected
                    ? "border-acc bg-acc-soft text-acc"
                    : "border-line bg-canvas text-ink hover:bg-col"
                }`}
              >
                {bucket.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="pt-2.5 border-t border-line flex items-center justify-between gap-2">
        <span className="font-mono text-[11.5px] text-muted">
          {active
            ? `${matchCount} of ${totalCount} cards match`
            : `${totalCount} ${totalCount === 1 ? "card" : "cards"}`}
        </span>
        {active && (
          <button
            type="button"
            onClick={onClearFilters}
            className="text-[12px] font-medium text-acc hover:underline cursor-pointer"
          >
            Clear all
          </button>
        )}
      </div>
    </div>
  );
}
