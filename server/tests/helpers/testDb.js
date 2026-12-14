import mongoose from "mongoose";
import { env } from "../../src/config/env.js";

export async function connectTestDb(suiteName) {
  const safeName = suiteName.replace(/[^a-z0-9_]/gi, "_").toLowerCase();
  const url = new URL(process.env.MONGO_TEST_URI || env.mongoUri);
  url.pathname = `/collabboard_test_${safeName}`;
  const uri = url.toString();

  if (!uri.includes("_test_")) {
    throw new Error(`Refusing to run tests against non-test DB: ${uri}`);
  }

  await mongoose.connect(uri);
}

export async function clearTestDb() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

export async function disconnectTestDb() {
  await mongoose.disconnect();
}