import { io } from "socket.io-client";
import { useAuthStore } from "../store/authStore";
import { refreshAccessToken } from "./client";
import { registerSocketInstance } from "./socketRegistry";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

let socketInstance = null;
let retriedExpired = false;

export function getSocket() {
  const token = useAuthStore.getState().accessToken;
  if (!token) return null;

  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      auth: { token },
      autoConnect: false,
      transports: ["websocket", "polling"],
    });

    registerSocketInstance(socketInstance);

    socketInstance.on("connect", () => {
      retriedExpired = false;
    });

    socketInstance.on("connect_error", async (err) => {
      if (err?.message === "TOKEN_EXPIRED" && !retriedExpired) {
        retriedExpired = true;
        try {
          const data = await refreshAccessToken();
          useAuthStore.getState().setSession(data);
          socketInstance.auth = { token: data.accessToken };
          socketInstance.connect();
        } catch {
          useAuthStore.getState().clearSession(true);
        }
      }
    });
  } else {
    socketInstance.auth = { token };
  }

  if (!socketInstance.connected) {
    socketInstance.connect();
  }

  return socketInstance;
}
