import "dotenv/config";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { MongoClient } from "mongodb";
import Pusher from "pusher";
import { createApp } from "./app.js";
import { ROOM_DEFINITIONS } from "./constants.js";
import { startMessageStream } from "./realtime.js";

function requiredEnvironment(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const mongoUri = requiredEnvironment("MONGODB_URI");
const firebaseProjectId = requiredEnvironment("FIREBASE_PROJECT_ID");
const pusher = new Pusher({
  appId: requiredEnvironment("PUSHER_APP_ID"),
  key: requiredEnvironment("PUSHER_KEY"),
  secret: requiredEnvironment("PUSHER_SECRET"),
  cluster: requiredEnvironment("PUSHER_CLUSTER"),
  useTLS: true,
});
const port = Number(process.env.PORT || 3001);
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const databaseName = process.env.MONGODB_DB || "homework3";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer from 1 to 65535.");
}

if (getApps().length === 0) {
  initializeApp({ credential: applicationDefault(), projectId: firebaseProjectId });
}
const firebaseAuth = getAuth();
const mongoClient = new MongoClient(mongoUri);
await mongoClient.connect();

const database = mongoClient.db(databaseName);
const rooms = database.collection("rooms");
const messages = database.collection("messages");
await Promise.all([
  rooms.createIndex({ slug: 1 }, { unique: true }),
  messages.createIndex({ roomId: 1, createdAt: 1 }),
  ...ROOM_DEFINITIONS.map((room) =>
    rooms.updateOne({ slug: room.slug }, { $setOnInsert: room }, { upsert: true }),
  ),
]);

const streamState = startMessageStream(messages, pusher);
const app = createApp({
  messages,
  verifyIdToken: (token) => firebaseAuth.verifyIdToken(token),
  pusher,
  streamState,
  clientOrigin,
});
const server = app.listen(port, () => {
  console.log(`Chat API listening on port ${port}.`);
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down.`);
  try {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await streamState.close();
    await mongoClient.close();
    process.exitCode = 0;
  } catch (error) {
    console.error("Graceful shutdown failed.", error);
    process.exitCode = 1;
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
