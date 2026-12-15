import http from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { io as ioClient } from "socket.io-client";
import app from "../src/app.js";
import { initSocketServer } from "../src/sockets/index.js";
import {
  clearTestDb,
  connectTestDb,
  disconnectTestDb,
} from "./helpers/testDb.js";

async function registerUser(name, email) {
  const res = await request(app).post("/api/v1/auth/register").send({
    name,
    email,
    password: "Password123!",
  });
  return {
    user: res.body.data.user,
    token: res.body.data.accessToken,
  };
}

function connectSocket(baseUrl, token) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      auth: { token },
      transports: ["websocket"],
      reconnection: false,
    });
    socket.once("connect", () => resolve(socket));
    socket.once("connect_error", (err) => {
      socket.close();
      reject(err);
    });
  });
}

describe("Security Hardening & Data Leakage Prevention", () => {
  let httpServer;
  let ioServer;
  let baseUrl;

  before(async () => {
    await connectTestDb("security");
    httpServer = http.createServer(app);
    ioServer = initSocketServer(httpServer, app);
    await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
    const { port } = httpServer.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  after(async () => {
    await new Promise((resolve) => ioServer.close(resolve));
    await disconnectTestDb();
  });

  it("blocks NoSQL operator keys ($gt, $ne) and prototype pollution keys", async () => {
    const owner = await registerUser("Alice", "alice@example.com");

    const mongoBody = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: { $gt: "" }, password: "Password123!" });
    assert.equal(mongoBody.status, 400);

    const mongoQuery = await request(app)
      .get("/api/v1/workspaces?id[$ne]=1")
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(mongoQuery.status, 400);

    const protoRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send('{"name":"Test","__proto__":{"admin":true}}')
      .set("Content-Type", "application/json");
    assert.equal(protoRes.status, 400);
  });

  it("blocks untrusted cross-site Origin headers on cookie refresh/logout endpoints", async () => {
    const agent = request.agent(app);
    await agent.post("/api/v1/auth/register").send({
      name: "Alice",
      email: "alice@example.com",
      password: "Password123!",
    });

    const evilRefresh = await agent
      .post("/api/v1/auth/refresh")
      .set("Origin", "https://evil-attacker.example.com");
    assert.equal(evilRefresh.status, 403);

    const evilLogout = await agent
      .post("/api/v1/auth/logout")
      .set("Origin", "https://evil-attacker.example.com");
    assert.equal(evilLogout.status, 403);
  });

  it("ejects removed members from active Socket.IO board rooms immediately", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const member = await registerUser("Sam", "sam@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Sec Team" });
    const wsId = wsRes.body.data.workspace.id;

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: member.user.email, role: "editor" });

    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Private Board", template: "sprint" });
    const boardId = boardRes.body.data.board.id;

    const samSocket = await connectSocket(baseUrl, member.token);
    await new Promise((resolve) => {
      samSocket.emit("board:join", { boardId }, (ack) => {
        assert.equal(ack.ok, true);
        resolve();
      });
    });

    const revokedPromise = new Promise((resolve) => {
      samSocket.once("board:access-revoked", (payload) => resolve(payload));
    });

    const removeRes = await request(app)
      .delete(`/api/v1/workspaces/${wsId}/members/${member.user.id}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(removeRes.status, 200);

    const revoked = await revokedPromise;
    assert.equal(revoked.boardId, boardId);
    samSocket.close();
  });
});
