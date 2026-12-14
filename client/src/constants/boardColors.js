export const BOARD_COLORS = [
  {
    id: "blue",
    name: "Blue",
    bandBg: "bg-label-backend-bg",
    bandText: "text-label-backend",
    dot: "bg-label-backend",
  },
  {
    id: "amber",
    name: "Amber",
    bandBg: "bg-label-design-bg",
    bandText: "text-label-design",
    dot: "bg-label-design",
  },
  {
    id: "sage",
    name: "Sage",
    bandBg: "bg-label-research-bg",
    bandText: "text-label-research",
    dot: "bg-label-research",
  },
  {
    id: "rose",
    name: "Rose",
    bandBg: "bg-label-bug-bg",
    bandText: "text-label-bug",
    dot: "bg-label-bug",
  },
  {
    id: "plum",
    name: "Plum",
    bandBg: "bg-label-infra-bg",
    bandText: "text-label-infra",
    dot: "bg-label-infra",
  },
  {
    id: "slate",
    name: "Slate",
    bandBg: "bg-col",
    bandText: "text-muted",
    dot: "bg-muted",
  },
];

export const BOARD_COLOR_MAP = Object.fromEntries(
  BOARD_COLORS.map((c) => [c.id, c])
);

export const BOARD_TEMPLATES = [
  {
    id: "blank",
    title: "Blank",
    subtitle: "No lists yet",
    lists: [],
  },
  {
    id: "sprint",
    title: "Sprint",
    subtitle: "Backlog, In progress, In review, Done",
    lists: ["Backlog", "In progress", "In review", "Done"],
  },
  {
    id: "bug",
    title: "Bug tracker",
    subtitle: "Reported, Triaging, Fixing, Verified",
    lists: ["Reported", "Triaging", "Fixing", "Verified"],
  },
  {
    id: "content",
    title: "Content calendar",
    subtitle: "Ideas, Drafting, Review, Published",
    lists: ["Ideas", "Drafting", "Review", "Published"],
  },
];