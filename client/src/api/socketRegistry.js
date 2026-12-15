let activeSocket = null;

export function registerSocketInstance(socket) {
  activeSocket = socket;
}

export function getSocketId() {
  return activeSocket?.connected ? activeSocket.id : null;
}

export function disconnectRegisteredSocket() {
  if (activeSocket) {
    activeSocket.disconnect();
    activeSocket = null;
  }
}
