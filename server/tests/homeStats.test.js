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

describe("Home Board Stats & Up Next API", () => {
  before(async () => {
    await connectTestDb("home-stats");
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  after(async () => {
    await disconnectTestDb();
  });

  it("returns board card/done segment stats, last activity, and sorted Up Next cards", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const editor = await registerUser("Sam", "sam@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Home Team" });
    const wsId = wsRes.body.data.workspace.id;

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: editor.user.email, role: "editor" });

    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Sprint 14", template: "sprint" });
    const boardId = boardRes.body.data.board.id;

    const detail = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    const [backlog, , , done] = detail.body.data.lists;

    // Card 1: due later, assigned to Alice
    const c1 = await request(app)
      .post(`/api/v1/lists/${backlog.id}/cards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Later card" });
    await request(app)
      .patch(`/api/v1/cards/${c1.body.data.card.id}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        assignees: [owner.user.id],
        dueDate: new Date(Date.now() + 5 * 86400_000).toISOString(),
      });

    // Card 2: due sooner, assigned to Alice
    const c2 = await request(app)
      .post(`/api/v1/lists/${backlog.id}/cards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Urgent card" });
    await request(app)
      .patch(`/api/v1/cards/${c2.body.data.card.id}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        assignees: [owner.user.id],
        dueDate: new Date(Date.now() + 86400_000).toISOString(),
      });

    // Card 3: in Done list, assigned to Alice (excluded from Up Next)
    const c3 = await request(app)
      .post(`/api/v1/lists/${done.id}/cards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Already done" });
    await request(app)
      .patch(`/api/v1/cards/${c3.body.data.card.id}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ assignees: [owner.user.id] });

    const boardsRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(boardsRes.status, 200);
    const board = boardsRes.body.data.boards[0];
    assert.equal(board.cardCount, 3);
    assert.equal(board.doneCount, 1);
    assert.equal(board.segments.length, 4);
    assert.ok(board.lastActivity);
    assert.equal(board.lastActivity.actorName, "Alice");

    const upNextRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}/up-next`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(upNextRes.status, 200);
    assert.deepEqual(
      upNextRes.body.data.cards.map((c) => c.title),
      ["Urgent card", "Later card"]
    );

    // Editor has 0 assigned cards
    const editorUpNext = await request(app)
      .get(`/api/v1/workspaces/${wsId}/up-next`)
      .set("Authorization", `Bearer ${editor.token}`);
    assert.equal(editorUpNext.status, 200);
    assert.equal(editorUpNext.body.data.cards.length, 0);
  });
});
