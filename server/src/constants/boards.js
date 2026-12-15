export const BOARD_COLORS = Object.freeze([
  "blue",
  "amber",
  "sage",
  "rose",
  "plum",
  "slate",
]);

export const LABEL_COLORS = Object.freeze([
  "design",
  "backend",
  "bug",
  "research",
  "infra",
  "teal",
  "orange",
  "gray",
]);

export const DEFAULT_BOARD_LABELS = Object.freeze([
  { name: "Design", color: "design" },
  { name: "Backend", color: "backend" },
  { name: "Bug", color: "bug" },
  { name: "Research", color: "research" },
  { name: "Infra", color: "infra" },
]);

export const BOARD_TEMPLATES = Object.freeze({
  blank: [],
  sprint: ["Backlog", "In progress", "In review", "Done"],
  bug: ["Reported", "Triaging", "Fixing", "Verified"],
  content: ["Ideas", "Drafting", "Review", "Published"],
});

export const LIST_COLORS = Object.freeze([
  "default",
  "blue",
  "amber",
  "sage",
  "rose",
  "plum",
]);