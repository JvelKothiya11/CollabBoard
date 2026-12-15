import { create } from "zustand";
import { apiClient, refreshAccessToken } from "../api/client";
import { queryClient } from "../api/queryClient";
import { disconnectRegisteredSocket } from "../api/socketRegistry";
import { useWorkspaceStore } from "./workspaceStore";

let bootstrapPromise = null;

export const useAuthStore = create((set) => ({
  user: null,
  accessToken: null,
  isAuthReady: false,
  sessionExpired: false,

  setSession: ({ user, accessToken }) =>
    set({
      user,
      accessToken,
      isAuthReady: true,
      sessionExpired: false,
    }),

  clearSession: (expired = false) =>
    set({
      user: null,
      accessToken: null,
      isAuthReady: true,
      sessionExpired: expired,
    }),

  bootstrapAuth: async () => {
    if (bootstrapPromise) {
      return bootstrapPromise;
    }

    bootstrapPromise = (async () => {
      try {
        const data = await refreshAccessToken();
        set({
          user: data.user,
          accessToken: data.accessToken,
          isAuthReady: true,
          sessionExpired: false,
        });
      } catch {
        set({
          user: null,
          accessToken: null,
          isAuthReady: true,
        });
      }
    })();

    return bootstrapPromise;
  },

  logout: async () => {
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // clear local session even if request fails
    } finally {
      disconnectRegisteredSocket();
      queryClient.clear();
      useWorkspaceStore.getState().setActiveWorkspaceId(null);
      set({
        user: null,
        accessToken: null,
        isAuthReady: true,
        sessionExpired: false,
      });
    }
  },
}));