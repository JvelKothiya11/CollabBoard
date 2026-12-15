import { create } from "zustand";

const STORAGE_KEY = "collabboard-recent";
const MAX_ITEMS = 8;

function loadRecent() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const useRecentStore = create((set) => ({
  items: typeof window !== "undefined" ? loadRecent() : [],
  recordRecent: (entry) =>
    set((state) => {
      if (!entry?.id || !entry?.path) return state;
      const key = `${entry.type}:${entry.id}`;
      const next = [
        entry,
        ...state.items.filter((i) => `${i.type}:${i.id}` !== key),
      ].slice(0, MAX_ITEMS);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage access issues
      }
      return { items: next };
    }),
}));
