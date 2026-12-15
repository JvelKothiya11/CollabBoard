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

describe("Notifications & Inbox API", () => {
  before(async () => {
    await connectTestDb("notifications");
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  after(async () => {
    await disconnectTestDb();
  });

  it("creates invite, assignment, mention, and reply notifications and enforces read ownership", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const editor = await registerUser("Sam", "sam@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Inbox Team" });
    const wsId = wsRes.body.data.workspace.id;

    // Invite -> creates invite notification for Sam
    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: editor.user.email, role: "editor" });

    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Sprint", template: "sprint" });
    const boardId = boardRes.body.data.board.id;

    const detail = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    const listId = detail.body.data.lists[0].id;

    const cardRes = await request(app)
      .post(`/api/v1/lists/${listId}/cards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Check alerts" });
    const cardId = cardRes.body.data.card.id;

    // Assign both Alice (self - ignored) and Sam (notified)
    await request(app)
      .patch(`/api/v1/cards/${cardId}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ assignees: [owner.user.id, editor.user.id] });

    // Mention Sam in a comment
    const commentRes = await request(app)
      .post(`/api/v1/cards/${cardId}/comments`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ text: "Hey @Sam please review this card" });
    const commentId = commentRes.body.data.comment.id;

    // Sam checks Inbox -> 3 unread (mention, assigned, invite)
    const samInbox = await request(app)
      .get("/api/v1/notifications?unreadOnly=true")
      .set("Authorization", `Bearer ${editor.token}`);
    assert.equal(samInbox.status, 200);
    assert.equal(samInbox.body.data.unreadCount, 3);
    assert.deepEqual(
      samInbox.body.data.notifications.map((n) => n.type),
      ["mention", "assigned", "invite"]
    );

    const targetNotifId = samInbox.body.data.notifications[0].id;

    // Another user cannot mark Sam's notification read
    const aliceMark = await request(app)
      .patch(`/api/v1/notifications/${targetNotifId}/read`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(aliceMark.status, 403);

    // Sam marks one read -> unreadCount drops to 2
    const samMark = await request(app)
      .patch(`/api/v1/notifications/${targetNotifId}/read`)
      .set("Authorization", `Bearer ${editor.token}`);
    assert.equal(samMark.status, 200);
    assert.equal(samMark.body.data.unreadCount, 2);

    // Sam replies to Alice's comment -> Alice gets reply notification
    await request(app)
      .post(`/api/v1/cards/${cardId}/comments`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ text: "Reviewed and approved!", parentId: commentId });

    const aliceInbox = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(aliceInbox.status, 200);
    assert.equal(aliceInbox.body.data.unreadCount, 1);
    assert.equal(aliceInbox.body.data.notifications[0].type, "reply");

    // Sam marks all remaining read
    const markAll = await request(app)
      .post("/api/v1/notifications/read-all")
      .set("Authorization", `Bearer ${editor.token}`);
    assert.equal(markAll.status, 200);
    assert.equal(markAll.body.data.unreadCount, 0);
  });
});
