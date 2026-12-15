export const DUE_FILTERS = [
  { id: "overdue", label: "Overdue" },
  { id: "week", label: "This week" },
  { id: "none", label: "No date" },
];

function parseListParam(searchParams, key) {
  const raw = searchParams.get(key);
  if (!raw) return [];
  return raw
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

export function parseBoardFilters(searchParams) {
  return {
    assignee: parseListParam(searchParams, "assignee"),
    label: parseListParam(searchParams, "label"),
    due: parseListParam(searchParams, "due"),
  };
}

export function hasActiveFilters(filters) {
  return (
    filters.assignee.length > 0 ||
    filters.label.length > 0 ||
    filters.due.length > 0
  );
}

export function toggleFilterInParams(searchParams, key, value) {
  const next = new URLSearchParams(searchParams);
  const current = parseListParam(next, key);
  const exists = current.includes(value);
  const updated = exists
    ? current.filter((v) => v !== value)
    : [...current, value];

  if (updated.length === 0) {
    next.delete(key);
  } else {
    next.set(key, updated.join(","));
  }
  return next;
}

export function clearFiltersInParams(searchParams) {
  const next = new URLSearchParams(searchParams);
  next.delete("assignee");
  next.delete("label");
  next.delete("due");
  return next;
}

export function cardMatchesFilters(
  card,
  filters,
  { currentUserId, nowMs = Date.now() } = {}
) {
  if (!hasActiveFilters(filters)) return true;

  if (filters.assignee.length > 0) {
    const cardAssignees = (card.assignees || []).map(String);
    const wantsUnassigned = filters.assignee.includes("unassigned");
    const targetIds = new Set(
      filters.assignee
        .filter((v) => v !== "unassigned")
        .map((v) => (v === "me" ? String(currentUserId || "") : String(v)))
        .filter(Boolean)
    );

    const matchesUnassigned = wantsUnassigned && cardAssignees.length === 0;
    const matchesUser = cardAssignees.some((id) => targetIds.has(id));
    if (!matchesUnassigned && !matchesUser) return false;
  }

  if (filters.label.length > 0) {
    const cardLabels = card.labels || [];
    const matchesLabel = filters.label.some((wanted) => {
      const needle = wanted.toLowerCase();
      return cardLabels.some(
        (l) =>
          l.name?.toLowerCase() === needle || l.color?.toLowerCase() === needle
      );
    });
    if (!matchesLabel) return false;
  }

  if (filters.due.length > 0) {
    const weekAheadMs = nowMs + 7 * 24 * 60 * 60 * 1000;
    const dueMs = card.dueDate ? new Date(card.dueDate).getTime() : null;

    const matchesDue = filters.due.some((bucket) => {
      if (bucket === "none") return dueMs === null;
      if (dueMs === null) return false;
      if (bucket === "overdue") return dueMs < nowMs;
      if (bucket === "week") return dueMs >= nowMs && dueMs <= weekAheadMs;
      return false;
    });

    if (!matchesDue) return false;
  }

  return true;
}
