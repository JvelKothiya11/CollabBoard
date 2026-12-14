import { create } from "zustand";

const STORAGE_KEY = "collabboard-active-workspace";

function getInitialWorkspaceId() {
  try {
    return localStorage.getItem(STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export const useWorkspaceStore = create((set) => ({
  activeWorkspaceId: getInitialWorkspaceId(),
  setActiveWorkspaceId: (id) => {
    try {
      if (id) {
        localStorage.setItem(STORAGE_KEY, id);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
    set({ activeWorkspaceId: id });
  },
}));