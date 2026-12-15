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

describe("Board Labels CRUD & RBAC API", () => {
  before(async () => {
    await connectTestDb("labels");
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  after(async () => {
    await disconnectTestDb();
  });

  it("enforces role permissions for create, update, cascade, and delete of board labels", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const editor = await registerUser("Sam", "sam@example.com");
    const viewer = await registerUser("Lee", "lee@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Core Team" });
    const wsId = wsRes.body.data.workspace.id;

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: editor.user.email, role: "editor" });

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: viewer.user.email, role: "viewer" });

    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Product", template: "sprint" });
    const boardId = boardRes.body.data.board.id;
    assert.equal(boardRes.body.data.board.labels.length, 5);

    const boardDetail = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${viewer.token}`);
    assert.equal(boardDetail.status, 200);
    const listId = boardDetail.body.data.lists[0].id;

    // Viewer cannot create labels
    const viewerCreate = await request(app)
      .post(`/api/v1/boards/${boardId}/labels`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .send({ name: "Blocked", color: "bug" });
    assert.equal(viewerCreate.status, 403);

    // Editor creates a custom label
    const editorCreate = await request(app)
      .post(`/api/v1/boards/${boardId}/labels`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ name: "Urgent", color: "orange" });
    assert.equal(editorCreate.status, 201);
    const labelId = editorCreate.body.data.label.id;
    assert.equal(editorCreate.body.data.label.name, "Urgent");

    // Duplicate name rejected (409)
    const dupCreate = await request(app)
      .post(`/api/v1/boards/${boardId}/labels`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ name: "urgent", color: "bug" });
    assert.equal(dupCreate.status, 409);

    // Attach label to a card
    const cardRes = await request(app)
      .post(`/api/v1/lists/${listId}/cards`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ title: "Fix timeout" });
    const cardId = cardRes.body.data.card.id;

    await request(app)
      .patch(`/api/v1/cards/${cardId}`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ labels: [{ name: "Urgent", color: "orange" }] });

    // Viewer cannot update labels
    const viewerPatch = await request(app)
      .patch(`/api/v1/boards/${boardId}/labels/${labelId}`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .send({ name: "Critical", color: "bug" });
    assert.equal(viewerPatch.status, 403);

    // Editor renames/recolors label -> cascades onto existing card
    const editorPatch = await request(app)
      .patch(`/api/v1/boards/${boardId}/labels/${labelId}`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ name: "Critical", color: "bug" });
    assert.equal(editorPatch.status, 200);

    const afterPatchBoard = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${viewer.token}`);
    assert.deepEqual(afterPatchBoard.body.data.cards[0].labels, [
      { name: "Critical", color: "bug" },
    ]);

    // Editor & Viewer cannot delete board labels (Owner only)
    const viewerDel = await request(app)
      .delete(`/api/v1/boards/${boardId}/labels/${labelId}`)
      .set("Authorization", `Bearer ${viewer.token}`);
    assert.equal(viewerDel.status, 403);

    const editorDel = await request(app)
      .delete(`/api/v1/boards/${boardId}/labels/${labelId}`)
      .set("Authorization", `Bearer ${editor.token}`);
    assert.equal(editorDel.status, 403);

    // Owner deletes label -> removes from board & pulls from card
    const ownerDel = await request(app)
      .delete(`/api/v1/boards/${boardId}/labels/${labelId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(ownerDel.status, 200);
    assert.equal(
      ownerDel.body.data.board.labels.some((l) => l.id === labelId),
      false
    );

    const afterDelBoard = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(afterDelBoard.body.data.cards[0].labels.length, 0);
  });
});
