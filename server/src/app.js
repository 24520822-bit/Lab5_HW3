import cors from "cors";
import express from "express";
import { ALLOWED_ROOM_IDS, ROOM_DEFINITIONS } from "./constants.js";
import { createAuthMiddleware } from "./auth.js";
import { parseMessageLimit, validateMessageInput } from "./validation.js";
import { sanitizeMessage } from "./realtime.js";

function isValidRoomId(roomId) {
  return ALLOWED_ROOM_IDS.includes(roomId);
}

export function createApp({ messages, verifyIdToken, pusher, streamState, clientOrigin }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: clientOrigin, methods: ["GET", "POST"], allowedHeaders: ["Content-Type", "Authorization"] }));
  app.use(express.json({ limit: "16kb" }));
  const requireAuth = createAuthMiddleware(verifyIdToken);

  app.get("/api/health", (_request, response) => {
    if (!streamState.isActive()) {
      response.status(503).json({ status: "unavailable", streamActive: false });
      return;
    }
    response.status(200).json({ status: "ok", streamActive: true });
  });

  app.use("/api", requireAuth);

  app.post("/api/pusher/auth", async (request, response) => {
    const { socket_id: socketId, channel_name: channelName } = request.body || {};
    const allowedChannel = typeof channelName === "string"
      && /^private-room-(community-appeal-hub|hen-ho-nhung-khong-yeu)$/.test(channelName);
    if (typeof socketId !== "string" || !/^\d+\.\d+$/.test(socketId) || !allowedChannel) {
      response.status(403).json({ error: "Channel authorization denied." });
      return;
    }
    try {
      response.json(pusher.authorizeChannel(socketId, channelName));
    } catch (error) {
      response.status(500).json({ error: "Unable to authorize realtime channel." });
    }
  });

  app.get("/api/rooms", (_request, response) => {
    response.json({ rooms: ROOM_DEFINITIONS });
  });

  app.get("/api/rooms/:roomId/messages", async (request, response, next) => {
    if (!isValidRoomId(request.params.roomId)) {
      response.status(404).json({ error: "Room not found." });
      return;
    }
    const parsedLimit = parseMessageLimit(request.query.limit);
    if (parsedLimit.error) {
      response.status(400).json({ error: parsedLimit.error });
      return;
    }
    try {
      const documents = await messages
        .find({ roomId: request.params.roomId })
        .sort({ createdAt: 1 })
        .limit(parsedLimit.value)
        .toArray();
      response.json({ messages: documents.map(sanitizeMessage).filter(Boolean) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/rooms/:roomId/messages", async (request, response, next) => {
    const validated = validateMessageInput(request.params.roomId, request.body);
    if (validated.error) {
      response.status(validated.error === "Unknown room." ? 404 : 400).json({ error: validated.error });
      return;
    }
    try {
      const document = {
        roomId: validated.value.room.slug,
        text: validated.value.text,
        metadata: validated.value.metadata,
        sender: request.user,
        createdAt: new Date(),
      };
      const result = await messages.insertOne(document);
      document._id = result.insertedId;
      response.status(201).json({ message: sanitizeMessage(document) });
    } catch (error) {
      next(error);
    }
  });

  app.use((error, _request, response, _next) => {
    if (error?.type === "entity.parse.failed") {
      response.status(400).json({ error: "Request body must be valid JSON." });
      return;
    }
    if (error?.type === "entity.too.large") {
      response.status(413).json({ error: "Request body is too large." });
      return;
    }
    console.error("Unhandled API error.", error);
    response.status(500).json({ error: "Internal server error." });
  });

  return app;
}
