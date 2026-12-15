export const LABEL_COLOR_PALETTE = [
  {
    id: "design",
    label: "Amber",
    cls: "bg-label-design-bg text-label-design",
    swatchCls: "bg-[var(--l-design)]",
  },
  {
    id: "backend",
    label: "Blue",
    cls: "bg-label-backend-bg text-label-backend",
    swatchCls: "bg-[var(--l-backend)]",
  },
  {
    id: "bug",
    label: "Red",
    cls: "bg-label-bug-bg text-label-bug",
    swatchCls: "bg-[var(--l-bug)]",
  },
  {
    id: "research",
    label: "Green",
    cls: "bg-label-research-bg text-label-research",
    swatchCls: "bg-[var(--l-research)]",
  },
  {
    id: "infra",
    label: "Purple",
    cls: "bg-label-infra-bg text-label-infra",
    swatchCls: "bg-[var(--l-infra)]",
  },
  {
    id: "teal",
    label: "Teal",
    cls: "bg-label-teal-bg text-label-teal",
    swatchCls: "bg-[var(--l-teal)]",
  },
  {
    id: "orange",
    label: "Orange",
    cls: "bg-label-orange-bg text-label-orange",
    swatchCls: "bg-[var(--l-orange)]",
  },
  {
    id: "gray",
    label: "Stone",
    cls: "bg-label-gray-bg text-label-gray",
    swatchCls: "bg-[var(--l-gray)]",
  },
];

export const LABEL_STYLE_MAP = Object.fromEntries(
  LABEL_COLOR_PALETTE.map((item) => [item.id, item.cls])
);

export const DEFAULT_LABELS = [
  { name: "Design", color: "design" },
  { name: "Backend", color: "backend" },
  { name: "Bug", color: "bug" },
  { name: "Research", color: "research" },
  { name: "Infra", color: "infra" },
];

export function collectBoardLabels(cards = [], boardLabels = null) {
  const byName = new Map();

  if (Array.isArray(boardLabels)) {
    for (const lbl of boardLabels) {
      const name = lbl?.name?.trim();
      const color = lbl?.color || "backend";
      if (!name) continue;
      const key = name.toLowerCase();
      if (!byName.has(key)) {
        byName.set(key, { id: lbl.id || null, name, color });
      }
    }
  }

  for (const card of cards) {
    for (const lbl of card.labels || []) {
      const name = lbl?.name?.trim();
      const color = lbl?.color || "backend";
      if (!name) continue;
      const key = name.toLowerCase();
      if (!byName.has(key)) {
        byName.set(key, { id: null, name, color });
      }
    }
  }

  if (!Array.isArray(boardLabels)) {
    for (const preset of DEFAULT_LABELS) {
      const key = preset.name.toLowerCase();
      if (!byName.has(key)) {
        byName.set(key, { id: null, ...preset });
      }
    }
  }

  return Array.from(byName.values());
}
