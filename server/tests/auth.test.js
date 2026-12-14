import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { User } from "../src/models/User.js";
import { RefreshToken } from "../src/models/RefreshToken.js";

function getTestMongoUri() {
  if (process.env.MONGO_TEST_URI) {
    return process.env.MONGO_TEST_URI;
  }
  const url = new URL(env.mongoUri);
  url.pathname = "/collabboard_test";
  return url.toString();
}

describe("Auth API", () => {
  before(async () => {
    const testUri = getTestMongoUri();
    if (!testUri.includes("_test")) {
      throw new Error(`Refusing to run tests against non-test DB: ${testUri}`);
    }
    await mongoose.connect(testUri);
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await RefreshToken.deleteMany({});
  });

  after(async () => {
    await mongoose.disconnect();
  });

  it("registers a new user, sets httpOnly cookie, and hides passwordHash", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      name: "Alice",
      email: "Alice@Example.com",
      password: "Password123!",
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, "alice@example.com");
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.ok(res.body.data.accessToken);

    const cookies = res.headers["set-cookie"];
    assert.ok(cookies && cookies[0].includes("refreshToken="));
    assert.ok(cookies[0].includes("HttpOnly"));
  });

  it("rejects duplicate registration (409) and invalid input (400)", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Alice",
      email: "alice@example.com",
      password: "Password123!",
    });

    const dup = await request(app).post("/api/v1/auth/register").send({
      name: "Alice Two",
      email: "ALICE@example.com",
      password: "Password123!",
    });
    assert.equal(dup.status, 409);

    const bad = await request(app).post("/api/v1/auth/register").send({
      name: "A",
      email: "not-an-email",
      password: "123",
    });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.success, false);
  });

  it("logs in and accesses /auth/me with valid Bearer token", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Bob",
      email: "bob@example.com",
      password: "Password123!",
    });

    const badLogin = await request(app).post("/api/v1/auth/login").send({
      email: "bob@example.com",
      password: "WrongPassword!",
    });
    assert.equal(badLogin.status, 401);

    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "bob@example.com",
      password: "Password123!",
    });
    assert.equal(loginRes.status, 200);

    const token = loginRes.body.data.accessToken;
    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, "bob@example.com");

    const unauthRes = await request(app).get("/api/v1/auth/me");
    assert.equal(unauthRes.status, 401);
  });

  it("rotates refresh tokens and revokes all sessions on token reuse", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send({
      name: "Carol",
      email: "carol@example.com",
      password: "Password123!",
    });
    const cookie1 = reg.headers["set-cookie"];
    const token1 = reg.body.data.accessToken;

    // Legitimate refresh rotates cookie1 -> cookie2
    const refresh1 = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie1);
    assert.equal(refresh1.status, 200);
    const cookie2 = refresh1.headers["set-cookie"];
    assert.notEqual(refresh1.body.data.accessToken, token1);
    assert.notEqual(cookie2[0], cookie1[0]);

    // Replay old cookie1 (theft/reuse!) -> 401 and revokes cookie2 too
    const replay = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie1);
    assert.equal(replay.status, 401);

    const afterRevoke = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie2);
    assert.equal(afterRevoke.status, 401);
  });

  it("revokes refresh token on logout", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send({
      name: "Dave",
      email: "dave@example.com",
      password: "Password123!",
    });
    const cookie = reg.headers["set-cookie"];

    const logoutRes = await request(app)
      .post("/api/v1/auth/logout")
      .set("Cookie", cookie);
    assert.equal(logoutRes.status, 200);

    const refreshAfterLogout = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie);
    assert.equal(refreshAfterLogout.status, 401);
  });
});