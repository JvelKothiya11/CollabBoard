import net from "node:net";

function createTcpForwarder(localPort, targetHost, targetPort) {
  return new Promise((resolve, reject) => {
    const server = net.createServer((clientSocket) => {
      const targetSocket = net.connect(targetPort, targetHost);
      clientSocket.pipe(targetSocket);
      targetSocket.pipe(clientSocket);

      const cleanup = () => {
        clientSocket.destroy();
        targetSocket.destroy();
      };
      clientSocket.on("error", cleanup);
      targetSocket.on("error", cleanup);
    });

    server.once("error", reject);
    server.listen(localPort, "127.0.0.1", () => resolve(server));
  });
}

export default async function globalSetup() {
  if (process.env.E2E_DOCKER !== "true") {
    return async () => {};
  }

  const clientProxy = await createTcpForwarder(5173, "client", 5173);
  const serverProxy = await createTcpForwarder(5000, "server", 5000);

  return async () => {
    await Promise.all([
      new Promise((resolve) => clientProxy.close(resolve)),
      new Promise((resolve) => serverProxy.close(resolve)),
    ]);
  };
}
