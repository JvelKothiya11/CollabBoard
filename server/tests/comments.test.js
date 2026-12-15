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

describe("Card Comments API", () => {
  before(async () => {
    await connectTestDb("comments");
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  after(async () => {
    await disconnectTestDb();
  });

  it("creates, lists, updates, deletes comments and enforces RBAC + authorship", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const editor = await registerUser("Sam", "sam@example.com");
    const viewer = await registerUser("Lee", "lee@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Product Team" });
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
      .send({ title: "Sprint", template: "sprint" });
    assert.equal(boardRes.status, 201);
    const boardId = boardRes.body.data.board.id;

    const boardDetail = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    const listId = boardDetail.body.data.lists[0].id;

    const cardRes = await request(app)
      .post(`/api/v1/lists/${listId}/cards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Add comments" });
    const cardId = cardRes.body.data.card.id;

    // Viewer cannot comment
    const viewerPost = await request(app)
      .post(`/api/v1/cards/${cardId}/comments`)
      .set("Authorization", `Bearer ${viewer.token}`)
      .send({ text: "Not allowed" });
    assert.equal(viewerPost.status, 403);

    // Editor posts comment
    const createRes = await request(app)
      .post(`/api/v1/cards/${cardId}/comments`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ text: "Looks good to ship" });
    assert.equal(createRes.status, 201);
    const commentId = createRes.body.data.comment.id;
    assert.equal(createRes.body.data.comment.author.name, "Sam");
    assert.equal(createRes.body.data.comment.editedAt, null);

    // Viewer can read comments & board commentCount
    const listRes = await request(app)
      .get(`/api/v1/cards/${cardId}/comments`)
      .set("Authorization", `Bearer ${viewer.token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.comments.length, 1);

    const boardWithCount = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${viewer.token}`);
    assert.equal(boardWithCount.body.data.cards[0].commentCount, 1);

    // Another user (even Owner) cannot edit Editor's comment
    const ownerEdit = await request(app)
      .patch(`/api/v1/comments/${commentId}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ text: "Hijack" });
    assert.equal(ownerEdit.status, 403);

    // Editor edits own comment -> sets editedAt
    const editorEdit = await request(app)
      .patch(`/api/v1/comments/${commentId}`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ text: "Ready to ship today" });
    assert.equal(editorEdit.status, 200);
    assert.equal(editorEdit.body.data.comment.text, "Ready to ship today");
    assert.ok(editorEdit.body.data.comment.editedAt);

    // Owner replies to Editor's comment (1-level thread)
    const replyRes = await request(app)
      .post(`/api/v1/cards/${cardId}/comments`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ text: "Thanks! Merging now.", parentId: commentId });
    assert.equal(replyRes.status, 201);
    assert.equal(String(replyRes.body.data.comment.parentId), commentId);
    const replyId = replyRes.body.data.comment.id;

    // Replying to a reply flattens to the root comment (still 1 level)
    const nestedReplyRes = await request(app)
      .post(`/api/v1/cards/${cardId}/comments`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ text: "@Alice appreciate it!", parentId: replyId });
    assert.equal(nestedReplyRes.status, 201);
    assert.equal(String(nestedReplyRes.body.data.comment.parentId), commentId);

    // Owner can moderate-delete parent comment (cascade-deletes replies too)
    const delRes = await request(app)
      .delete(`/api/v1/comments/${commentId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(delRes.status, 200);

    const afterDel = await request(app)
      .get(`/api/v1/cards/${cardId}/comments`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(afterDel.body.data.comments.length, 0);
  });
});