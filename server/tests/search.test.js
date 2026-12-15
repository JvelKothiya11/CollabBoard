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

describe("Board & Workspace Search API", () => {
  before(async () => {
    await connectTestDb("search");
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  after(async () => {
    await disconnectTestDb();
  });

  it("searches cards by title/description/#label/due, escapes regex chars, and enforces membership", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const outsider = await registerUser("Eve", "eve@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Search Ops" });
    const wsId = wsRes.body.data.workspace.id;

    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Core Sprint", template: "sprint" });
    const boardId = boardRes.body.data.board.id;

    const detail = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    const listId = detail.body.data.lists[0].id;

    const c1 = await request(app)
      .post(`/api/v1/lists/${listId}/cards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        title: "Socket [handshake] fix",
        description: "Verify JWT on connect",
      });
    await request(app)
      .patch(`/api/v1/cards/${c1.body.data.card.id}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        labels: [{ name: "Backend", color: "backend" }],
        dueDate: new Date(Date.now() - 86400_000).toISOString(),
      });

    const c2 = await request(app)
      .post(`/api/v1/lists/${listId}/cards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Archived card" });
    await request(app)
      .patch(`/api/v1/cards/${c2.body.data.card.id}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ archived: true });

    // Non-member rejected
    const forbidden = await request(app)
      .get(`/api/v1/boards/${boardId}/search?q=Socket`)
      .set("Authorization", `Bearer ${outsider.token}`);
    assert.equal(forbidden.status, 403);

    // Regex metacharacters escaped cleanly
    const regexSafe = await request(app)
      .get(
        `/api/v1/boards/${boardId}/search?q=${encodeURIComponent("[handshake]")}`
      )
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(regexSafe.status, 200);
    assert.equal(regexSafe.body.data.cards.length, 1);
    assert.equal(regexSafe.body.data.cards[0].listTitle, "Backlog");

    // Prefix filters (#Backend due:overdue)
    const prefixed = await request(app)
      .get(
        `/api/v1/workspaces/${wsId}/search?q=${encodeURIComponent("#backend due:overdue")}`
      )
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(prefixed.status, 200);
    assert.equal(prefixed.body.data.cards.length, 1);

    // Excludes archived cards
    const archivedSearch = await request(app)
      .get(`/api/v1/boards/${boardId}/search?q=Archived`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(archivedSearch.status, 200);
    assert.equal(archivedSearch.body.data.cards.length, 0);
  });
});
