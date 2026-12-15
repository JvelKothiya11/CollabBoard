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

describe("Board Activity API", () => {
  before(async () => {
    await connectTestDb("activity");
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  after(async () => {
    await disconnectTestDb();
  });

  it("logs card/comment/move actions newest-first and paginates with cursor", async () => {
    const owner = await registerUser("Alice", "alice@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Engineering" });
    const wsId = wsRes.body.data.workspace.id;

    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Roadmap", template: "sprint" });
    assert.equal(boardRes.status, 201);
    const boardId = boardRes.body.data.board.id;

    const detail = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    const [backlog, inProgress] = detail.body.data.lists;

    const cardRes = await request(app)
      .post(`/api/v1/lists/${backlog.id}/cards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Ship activity drawer" });
    const cardId = cardRes.body.data.card.id;

    await request(app)
      .patch(`/api/v1/cards/${cardId}/move`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ listId: inProgress.id, position: 1000 });

    await request(app)
      .post(`/api/v1/cards/${cardId}/comments`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ text: "Starting work now" });

    // Page 1: limit 2
    const page1 = await request(app)
      .get(`/api/v1/boards/${boardId}/activity?limit=2`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.activities.length, 2);
    assert.equal(page1.body.data.hasMore, true);
    assert.ok(page1.body.data.nextCursor);
    assert.equal(page1.body.data.activities[0].action, "comment.added");
    assert.equal(page1.body.data.activities[1].action, "card.moved");
    assert.equal(page1.body.data.activities[1].meta.fromListTitle, "Backlog");
    assert.equal(page1.body.data.activities[1].meta.toListTitle, "In progress");

    // Page 2 using cursor
    const page2 = await request(app)
      .get(
        `/api/v1/boards/${boardId}/activity?limit=10&before=${page1.body.data.nextCursor}`
      )
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(page2.status, 200);
    assert.equal(page2.body.data.hasMore, false);
    assert.equal(page2.body.data.nextCursor, null);
    assert.deepEqual(
      page2.body.data.activities.map((a) => a.action),
      ["card.created", "board.created"]
    );
  });
});
