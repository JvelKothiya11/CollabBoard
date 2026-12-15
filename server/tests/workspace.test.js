import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import { setMailTransportForTest } from "../src/utils/mailer.js";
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

describe("Workspaces & RBAC API", () => {
  const sentEmails = [];

  before(async () => {
    await connectTestDb("workspace");
    setMailTransportForTest({
      sendMail: async (msg) => {
        sentEmails.push(msg);
        return { messageId: "ws-test-mail" };
      },
    });
  });

  beforeEach(async () => {
    await clearTestDb();
    sentEmails.length = 0;
  });

  after(async () => {
    setMailTransportForTest(null);
    await disconnectTestDb();
  });

  it("creates, lists, and gets workspace details with owner membership", async () => {
    const alice = await registerUser("Alice", "alice@example.com");
    const outsider = await registerUser("Outsider", "outsider@example.com");

    const createRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${alice.token}`)
      .send({ name: "Product Team" });

    assert.equal(createRes.status, 201);
    const wsId = createRes.body.data.workspace.id;
    assert.equal(createRes.body.data.workspace.role, "owner");

    const listRes = await request(app)
      .get("/api/v1/workspaces")
      .set("Authorization", `Bearer ${alice.token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.workspaces.length, 1);

    const detailRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}`)
      .set("Authorization", `Bearer ${alice.token}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.workspace.members.length, 1);

    // Non-member is blocked (403); invalid ID returns 400; missing ID returns 404
    const forbidden = await request(app)
      .get(`/api/v1/workspaces/${wsId}`)
      .set("Authorization", `Bearer ${outsider.token}`);
    assert.equal(forbidden.status, 403);

    const invalidId = await request(app)
      .get("/api/v1/workspaces/not-an-id")
      .set("Authorization", `Bearer ${alice.token}`);
    assert.equal(invalidId.status, 400);

    const missing = await request(app)
      .get("/api/v1/workspaces/650000000000000000000000")
      .set("Authorization", `Bearer ${alice.token}`);
    assert.equal(missing.status, 404);
  });

  it("enforces owner-only invites and handles duplicate/unregistered errors", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const editor = await registerUser("Bob", "bob@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Engineering" });
    const wsId = wsRes.body.data.workspace.id;

    // Owner invites Bob as editor
    const inviteBob = await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: "bob@example.com", role: "editor" });
    assert.equal(inviteBob.status, 201);
    assert.equal(inviteBob.body.data.member.role, "editor");

    // Duplicate invite -> 409
    const dupInvite = await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: "bob@example.com", role: "viewer" });
    assert.equal(dupInvite.status, 409);

    // Unregistered email -> creates pending invite + sends email
    const pendingInvite = await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: "nobody@example.com", role: "viewer" });
    assert.equal(pendingInvite.status, 201);
    assert.equal(pendingInvite.body.data.status, "invited");
    const inviteId = pendingInvite.body.data.invite.id;

    // Duplicate pending invite -> 409
    const dupPending = await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: "nobody@example.com", role: "editor" });
    assert.equal(dupPending.status, 409);

    // Editor cannot revoke pending invite -> 403
    const editorRevoke = await request(app)
      .delete(`/api/v1/workspaces/${wsId}/invites/${inviteId}`)
      .set("Authorization", `Bearer ${editor.token}`);
    assert.equal(editorRevoke.status, 403);

    // Owner revokes pending invite -> 200
    const ownerRevoke = await request(app)
      .delete(`/api/v1/workspaces/${wsId}/invites/${inviteId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(ownerRevoke.status, 200);

    // Re-invite unregistered user -> register with emailed token -> auto-joins workspace
    sentEmails.length = 0;
    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: "nobody@example.com", role: "viewer" });
    const tokenMatch = sentEmails[0].text.match(/invite=([^&\s]+)/);
    assert.ok(tokenMatch);

    const signupRes = await request(app).post("/api/v1/auth/register").send({
      name: "Nobody",
      email: "nobody@example.com",
      password: "Password123!",
      inviteToken: decodeURIComponent(tokenMatch[1]),
    });
    assert.equal(signupRes.status, 201);

    const joinedWs = await request(app)
      .get(`/api/v1/workspaces/${wsId}`)
      .set("Authorization", `Bearer ${signupRes.body.data.accessToken}`);
    assert.equal(joinedWs.status, 200);
    assert.equal(joinedWs.body.data.workspace.role, "viewer");
    assert.equal(joinedWs.body.data.workspace.pendingInvites.length, 0);

    // Cannot invite as owner -> 400
    const ownerRoleInvite = await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: "carol@example.com", role: "owner" });
    assert.equal(ownerRoleInvite.status, 400);

    // Editor cannot invite -> 403
    const editorInvite = await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${editor.token}`)
      .send({ email: "carol@example.com", role: "viewer" });
    assert.equal(editorInvite.status, 403);
  });

  it("updates roles, protects owner invariants, removes members, and deletes workspace", async () => {
    const owner = await registerUser("Alice", "alice@example.com");
    const bob = await registerUser("Bob", "bob@example.com");

    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Design" });
    const wsId = wsRes.body.data.workspace.id;

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/invite`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ email: "bob@example.com", role: "editor" });

    // Non-owner cannot change roles or delete workspace
    const bobPatch = await request(app)
      .patch(`/api/v1/workspaces/${wsId}/members/${bob.user.id}`)
      .set("Authorization", `Bearer ${bob.token}`)
      .send({ role: "viewer" });
    assert.equal(bobPatch.status, 403);

    const bobDeleteWs = await request(app)
      .delete(`/api/v1/workspaces/${wsId}`)
      .set("Authorization", `Bearer ${bob.token}`);
    assert.equal(bobDeleteWs.status, 403);

    // Owner changes Bob to viewer
    const updateRes = await request(app)
      .patch(`/api/v1/workspaces/${wsId}/members/${bob.user.id}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ role: "viewer" });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.member.role, "viewer");

    // Owner cannot demote or remove self
    const demoteOwner = await request(app)
      .patch(`/api/v1/workspaces/${wsId}/members/${owner.user.id}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ role: "editor" });
    assert.equal(demoteOwner.status, 400);

    const removeOwner = await request(app)
      .delete(`/api/v1/workspaces/${wsId}/members/${owner.user.id}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(removeOwner.status, 400);

    // Owner removes Bob; Bob loses access
    const removeBob = await request(app)
      .delete(`/api/v1/workspaces/${wsId}/members/${bob.user.id}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(removeBob.status, 200);

    const bobAccess = await request(app)
      .get(`/api/v1/workspaces/${wsId}`)
      .set("Authorization", `Bearer ${bob.token}`);
    assert.equal(bobAccess.status, 403);

    // Owner deletes workspace -> 404 afterwards
    const delWs = await request(app)
      .delete(`/api/v1/workspaces/${wsId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(delWs.status, 200);

    const afterDel = await request(app)
      .get(`/api/v1/workspaces/${wsId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    assert.equal(afterDel.status, 404);
  });
});