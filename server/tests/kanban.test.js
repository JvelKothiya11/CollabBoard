import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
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

describe("Kanban API (Boards, Lists, Cards)", () => {
  before(async () => {
    await connectTestDb("kanban");
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  after(async () => {
    await disconnectTestDb();
  });

  it("creates template boards, lists, and enforces viewer restrictions", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const viewer = await registerUser("Tej", "tej@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Core App" });
    const wsId = wsRes.body.data.workspace.id;

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: "tej@example.com", role: "viewer" });

    // Viewer cannot create a board
    const viewerCreate = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .send({ title: "Blocked", color: "blue" });
    assert.equal(viewerCreate.status, 403);

    // Owner creates Sprint template board -> 4 starter lists
    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Sprint 1", color: "blue", template: "sprint" });
    assert.equal(boardRes.status, 201);
    const boardId = boardRes.body.data.board.id;

    // Both owner and viewer can read the board
    const detail = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${viewer.token}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.lists.length, 4);
    assert.deepEqual(
      detail.body.data.lists.map((l) => l.position),
      [1000, 2000, 3000, 4000]
    );
  });

  it("handles card CRUD, assignee validation, 409 conflicts, moves, rebalance, and delete RBAC", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const editor = await registerUser("Bob", "bob@example.com");
    const outsider = await registerUser("Stranger", "stranger@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Engineering" });
    const wsId = wsRes.body.data.workspace.id;

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: "bob@example.com", role: "editor" });

    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ title: "Roadmap", color: "sage", template: "sprint" });
    const boardId = boardRes.body.data.board.id;

    const boardGet = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${editor.token}`);
    const [list1, list2] = boardGet.body.data.lists;
    const listColorRes = await request(app)
      .patch(`/api/v1/lists/${list1.id}`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ color: "sage" });
    assert.equal(listColorRes.status, 200);
    assert.equal(listColorRes.body.data.list.color, "sage");

    const badListColor = await request(app)
      .patch(`/api/v1/lists/${list1.id}`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ color: "neon" });
    assert.equal(badListColor.status, 400);

    // Create two cards in list1
    const c1 = await request(app)
      .post(`/api/v1/lists/${list1.id}/cards`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ title: "Setup Auth" });
    const c2 = await request(app)
      .post(`/api/v1/lists/${list1.id}/cards`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ title: "Add Socket.IO" });
    assert.equal(c1.status, 201);
    assert.equal(c2.body.data.card.position, 2000);

    // Reject assigning non-member
    const badAssign = await request(app)
      .patch(`/api/v1/cards/${c1.body.data.card.id}`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ assignees: [outsider.user.id] });
    assert.equal(badAssign.status, 400);

    // Update card with valid fields & capture updatedAt
    const staleTimestamp = c1.body.data.card.updatedAt;
    const updated = await request(app)
      .patch(`/api/v1/cards/${c1.body.data.card.id}`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({
        description: "JWT rotation implemented",
        labels: [{ name: "Backend", color: "backend" }],
        assignees: [editor.user.id],
        checklist: [{ text: "Write tests", done: true }],
        expectedUpdatedAt: staleTimestamp,
      });
    assert.equal(updated.status, 200);

    // Stale expectedUpdatedAt triggers 409 Conflict with serverCard
    const conflict = await request(app)
      .patch(`/api/v1/cards/${c1.body.data.card.id}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        description: "Conflicting overwrite",
        expectedUpdatedAt: staleTimestamp,
      });
    assert.equal(conflict.status, 409);
    assert.equal(
      conflict.body.error.details.serverCard.description,
      "JWT rotation implemented"
    );

    // Move card to list2 with tight gap to trigger automatic rebalance
    const moveRes = await request(app)
      .patch(`/api/v1/cards/${c1.body.data.card.id}/move`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ listId: list2.id, position: 0.00005 });
    assert.equal(moveRes.status, 200);
    assert.equal(moveRes.body.data.rebalanced, true);
    assert.equal(moveRes.body.data.card.position, 1000);

    // Editor cannot permanently delete card or board; Owner can
    const editorDelCard = await request(app)
      .delete(`/api/v1/cards/${c1.body.data.card.id}`)
      .set("Authorization", `Bearer ${editor.token}`);
    assert.equal(editorDelCard.status, 403);

    const ownerDelCard = await request(app)
      .delete(`/api/v1/cards/${c1.body.data.card.id}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(ownerDelCard.status, 200);

    const ownerDelBoard = await request(app)
      .delete(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(ownerDelBoard.status, 200);
  });
});