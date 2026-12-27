import { ALLOWED_ROOM_IDS, MESSAGE_EVENT, ROOM_DEFINITIONS } from "./constants.js";

export function sanitizeMessage(document) {
  if (!document || !ALLOWED_ROOM_IDS.includes(document.roomId)) return null;
  const room = ROOM_DEFINITIONS.find((item) => item.slug === document.roomId);
  const metadata = {};
  if (room.kind === "community") {
    if (document.metadata?.evidenceUrl) metadata.evidenceUrl = document.metadata.evidenceUrl;
    if (document.metadata?.verificationStatus) {
      metadata.verificationStatus = document.metadata.verificationStatus;
    }
  } else if (document.metadata?.tag) {
    metadata.tag = document.metadata.tag;
  }

  return {
    id: String(document._id),
    roomId: document.roomId,
    text: document.text,
    createdAt: new Date(document.createdAt).toISOString(),
    metadata,
    sender: {
      displayName: document.sender?.displayName || "",
    },
  };
}

export function startMessageStream(messages, pusher, logger = console) {
  const stream = messages.watch(
    [{
      $match: {
        operationType: "insert",
        "fullDocument.roomId": { $in: [...ALLOWED_ROOM_IDS] },
      },
    }],
    { fullDocument: "default" },
  );
  let active = true;

  stream.on("change", (change) => {
    const payload = sanitizeMessage(change.fullDocument);
    if (!payload) return;
    pusher.trigger(`private-room-${payload.roomId}`, MESSAGE_EVENT, payload)
      .catch((error) => logger.error("Unable to publish chat message.", error));
  });
  stream.on("error", (error) => {
    active = false;
    logger.error("MongoDB message Change Stream failed.", error);
  });

  return {
    stream,
    isActive: () => active && !stream.closed,
    close: () => {
      active = false;
      return stream.close();
    },
  };
}
