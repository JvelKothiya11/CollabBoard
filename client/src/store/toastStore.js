import { create } from "zustand";

let nextId = 1;

export const useToastStore = create((set) => ({
  toasts: [],

  addToast: ({ message, tone = "default" }) => {
    const id = nextId++;
    set((state) => ({
      toasts: [...state.toasts.slice(-1), { id, message, tone }],
    }));

    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 6000);
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));