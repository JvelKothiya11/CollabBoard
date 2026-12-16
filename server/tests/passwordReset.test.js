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

describe("Forgot & Reset Password API", () => {
  const sentEmails = [];

  before(async () => {
    await connectTestDb("password-reset");
    setMailTransportForTest({
      sendMail: async (msg) => {
        sentEmails.push(msg);
        return { messageId: "reset-test-mail" };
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

  it("avoids email enumeration, resets password atomically, rejects reuse, and revokes old sessions", async () => {
    const agent = request.agent(app);
    await agent.post("/api/v1/auth/register").send({
      name: "Alice",
      email: "alice@example.com",
      password: "OldPassword123!",
    });

    // Unknown email still returns 200 without sending mail
    const unknownRes = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "ghost@example.com" });
    assert.equal(unknownRes.status, 200);
    assert.equal(sentEmails.length, 0);

    // Known email receives reset link
    const knownRes = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "alice@example.com" });
    assert.equal(knownRes.status, 200);
    assert.equal(sentEmails.length, 1);

    const match = sentEmails[0].text.match(/token=([^\s]+)/);
    assert.ok(match);
    const rawToken = decodeURIComponent(match[1]);

    // Reusing previous password is rejected (400) without exposing "current password"
    const samePassRes = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: rawToken, password: "OldPassword123!" });
    assert.equal(samePassRes.status, 400);
    assert.equal(
      /current password/i.test(samePassRes.body.error.message),
      false
    );

    // Reset password succeeds with a new password
    const resetRes = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: rawToken, password: "NewPassword123!" });
    assert.equal(resetRes.status, 200);

    // Reusing the same token fails (400)
    const replayRes = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: rawToken, password: "AnotherPassword123!" });
    assert.equal(replayRes.status, 400);

    // Old refresh cookie was revoked
    const oldRefresh = await agent.post("/api/v1/auth/refresh");
    assert.equal(oldRefresh.status, 401);

    // Old password fails, new password succeeds
    const oldLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "alice@example.com", password: "OldPassword123!" });
    assert.equal(oldLogin.status, 401);

    const newLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "alice@example.com", password: "NewPassword123!" });
    assert.equal(newLogin.status, 200);
  });
});
