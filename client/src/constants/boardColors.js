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

export const LIST_COLORS = [
  {
    id: "default",
    name: "Default",
    colClass: "bg-col border-transparent",
    dotClass: "bg-muted/40",
    swatchClass: "bg-col",
  },
  {
    id: "blue",
    name: "Blue",
    colClass: "bg-label-backend-bg/45 border-label-backend/20",
    dotClass: "bg-label-backend",
    swatchClass: "bg-label-backend-bg",
  },
  {
    id: "amber",
    name: "Amber",
    colClass: "bg-label-design-bg/45 border-label-design/20",
    dotClass: "bg-label-design",
    swatchClass: "bg-label-design-bg",
  },
  {
    id: "sage",
    name: "Sage",
    colClass: "bg-label-research-bg/45 border-label-research/20",
    dotClass: "bg-label-research",
    swatchClass: "bg-label-research-bg",
  },
  {
    id: "rose",
    name: "Rose",
    colClass: "bg-label-bug-bg/45 border-label-bug/20",
    dotClass: "bg-label-bug",
    swatchClass: "bg-label-bug-bg",
  },
  {
    id: "plum",
    name: "Plum",
    colClass: "bg-label-infra-bg/45 border-label-infra/20",
    dotClass: "bg-label-infra",
    swatchClass: "bg-label-infra-bg",
  },
];

export const LIST_COLOR_MAP = Object.fromEntries(
  LIST_COLORS.map((c) => [c.id, c])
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