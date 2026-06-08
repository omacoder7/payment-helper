import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
const RedisMock = require("ioredis-mock");
import { setRedis, closeRedis } from "../src/config/redis";

let mongo: MongoMemoryServer | null = null;

export async function startTestInfra() {
  mongo = await MongoMemoryServer.create();
  mongoose.set("strictQuery", true);
  await mongoose.connect(mongo.getUri());
  setRedis(new RedisMock());
}

export async function stopTestInfra() {
  await mongoose.disconnect();
  if (mongo) {
    await mongo.stop();
    mongo = null;
  }
  await closeRedis();
}

export async function resetData() {
  const collections = await mongoose.connection.db!.collections();
  for (const c of collections) {
    await c.deleteMany({});
  }
}
