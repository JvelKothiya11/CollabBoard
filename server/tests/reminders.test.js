import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import { processDueReminders } from "../src/jobs/reminderJob.js";
import { escapeHtml, setMailTransportForTest } from "../src/utils/mailer.js";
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

describe("Due-Date Email Reminders & Mailer", () => {
  const sentMessages = [];

  before(async () => {
    await connectTestDb("reminders");
    setMailTransportForTest({
      sendMail: async (msg) => {
        sentMessages.push(msg);
        return { messageId: "test-msg-id" };
      },
    });
  });

  beforeEach(async () => {
    await clearTestDb();
    sentMessages.length = 0;
  });

  after(async () => {
    setMailTransportForTest(null);
    await disconnectTestDb();
  });

  it("escapes HTML in email payloads and sends card due reminders once per schedule", async () => {
    assert.equal(
      escapeHtml('<script>alert("xss")</script>'),
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
    );

    const owner = await registerUser("Alice", "alice@example.com");
    const wsRes = await request(app)
      .post("/api/v1/workspaces")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ name: "Mailer Team" });
    const wsId = wsRes.body.data.workspace.id;

    const boardRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/boards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Ops", template: "sprint" });
    const boardId = boardRes.body.data.board.id;

    const detail = await request(app)
      .get(`/api/v1/boards/${boardId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    const listId = detail.body.data.lists[0].id;

    const cardRes = await request(app)
      .post(`/api/v1/lists/${listId}/cards`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Renew <TLS> certs" });
    const cardId = cardRes.body.data.card.id;

    const dueIn45Min = new Date(Date.now() + 45 * 60_000).toISOString();
    const patchRes = await request(app)
      .patch(`/api/v1/cards/${cardId}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        assignees: [owner.user.id],
        dueDate: dueIn45Min,
        reminderOffsetMinutes: 60,
      });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.card.reminderOffsetMinutes, 60);

    // First run sends reminder
    const firstCount = await processDueReminders({ now: new Date() });
    assert.equal(firstCount, 1);
    assert.equal(sentMessages.length, 1);
    assert.equal(sentMessages[0].to, "alice@example.com");
    assert.ok(sentMessages[0].html.includes("Renew &lt;TLS&gt; certs"));

    // Second run is idempotent (doesn't duplicate)
    const secondCount = await processDueReminders({ now: new Date() });
    assert.equal(secondCount, 0);
    assert.equal(sentMessages.length, 1);

    // Updating due date resets reminderSentAt so a new reminder can fire
    const dueIn30Min = new Date(Date.now() + 30 * 60_000).toISOString();
    const resetRes = await request(app)
      .patch(`/api/v1/cards/${cardId}`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ dueDate: dueIn30Min });
    assert.equal(resetRes.body.data.card.reminderSentAt, null);

    const thirdCount = await processDueReminders({ now: new Date() });
    assert.equal(thirdCount, 1);
    assert.equal(sentMessages.length, 2);
  });
});
