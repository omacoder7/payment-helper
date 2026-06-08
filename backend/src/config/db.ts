// Управление подключением к MongoDB через Mongoose.
import mongoose from "mongoose";
import { env } from "./env";

export async function connectMongo(uri: string = env.MONGO_URI): Promise<void> {
  // strictQuery=true — безопасное поведение при фильтрации полей.
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri);
}

export async function disconnectMongo(): Promise<void> {
  await mongoose.disconnect();
}
