import http from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import request from "supertest";
import { io as ioClient } from "socket.io-client";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { initSocketServer } from "../src/sockets/index.js";
import {
  clearTestDb,
  connectTestDb,
  disconnectTestDb,
} from "./helpers/testDb.js";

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

async function registerUser(name, email) {
  const res = await request(app).post("/api/v1/auth/register").send({
    name,
    email,
    password: "Password123!",
  });
  return { user: res.body.data.user, token: res.body.data.accessToken };
}

describe("Socket.IO Real-Time Collaboration", () => {
  let httpServer;
  let ioServer;
  let baseUrl;

  before(async () => {
    await connectTestDb("socket");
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

  it("rejects missing and expired JWTs with typed errors", async () => {
    await assert.rejects(
      () => connectSocket(baseUrl, ""),
      (err) => err.message === "UNAUTHORIZED"
    );

    const expiredToken = jwt.sign(
      { sub: "650000000000000000000000" },
      env.jwtAccessSecret,
      { expiresIn: "-10s" }
    );
    await assert.rejects(
      () => connectSocket(baseUrl, expiredToken),
      (err) => err.message === "TOKEN_EXPIRED"
    );
  });

  it("enforces board membership on join and broadcasts presence + card:moved", async () => {
    const alice = await registerUser("Alice", "alice@example.com");
    const bob = await registerUser("Bob", "bob@example.com");
    const outsider = await registerUser("Outsider", "outsider@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${alice.token}`)
      .send({ name: "Realtime Team" });
    const wsId = wsRes.body.data.workspace.id;

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${alice.token}`)
      .send({ email: "bob@example.com", role: "editor" });

    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${alice.token}`)
      .send({ title: "Live Sprint", color: "blue", template: "sprint" });
    const boardId = boardRes.body.data.board.id;

    const boardGet = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${alice.token}`);
    const [list1, list2] = boardGet.body.data.lists;

    const cardRes = await request(app)
      .post(`/api/v1/lists/${list1.id}/cards`)
      .set("Authorization", `Bearer ${alice.token}`)
      .send({ title: "Live card" });
    const cardId = cardRes.body.data.card.id;

    const aliceSocket = await connectSocket(baseUrl, alice.token);
    const bobSocket = await connectSocket(baseUrl, bob.token);
    const outsiderSocket = await connectSocket(baseUrl, outsider.token);

    try {
      // Outsider is blocked on board:join
      const outsiderJoin = await new Promise((resolve) =>
        outsiderSocket.emit("board:join", { boardId }, resolve)
      );
      assert.equal(outsiderJoin.ok, false);

      // Alice and Bob join board room
      const aliceJoin = await new Promise((resolve) =>
        aliceSocket.emit("board:join", { boardId }, resolve)
      );
      assert.equal(aliceJoin.ok, true);

      const bobJoin = await new Promise((resolve) =>
        bobSocket.emit("board:join", { boardId }, resolve)
      );
      assert.equal(bobJoin.ok, true);
      assert.equal(bobJoin.users.length, 2);

      // Listen for card:moved on Bob's socket when Alice moves the card via REST
      const movedPromise = new Promise((resolve) => {
        bobSocket.once("card:moved", resolve);
      });

      const moveRes = await request(app)
        .patch(`/api/v1/cards/${cardId}/move`)
        .set("Authorization", `Bearer ${alice.token}`)
        .set("x-socket-id", aliceSocket.id)
        .send({ listId: list2.id, position: 1000 });
      assert.equal(moveRes.status, 200);

      const eventPayload = await movedPromise;
      assert.equal(eventPayload.card.id, cardId);
      assert.equal(eventPayload.fromListId, list1.id);
      assert.equal(eventPayload.toListId, list2.id);
      assert.equal(eventPayload.senderSocketId, aliceSocket.id);
    } finally {
      aliceSocket.close();
      bobSocket.close();
      outsiderSocket.close();
    }
  });
});