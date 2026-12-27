import { ROOM_DEFINITIONS } from "./constants.js";

const COMMUNITY_STATUSES = new Set(["pending", "verified", "disputed"]);
const TACTICAL_TAGS = new Set(["plan", "update", "alert"]);
const roomBySlug = new Map(ROOM_DEFINITIONS.map((room) => [room.slug, room]));

export function getRoom(roomId) {
  return roomBySlug.get(roomId) || null;
}

export function validateMessageInput(roomId, body) {
  const room = getRoom(roomId);
  if (!room) return { error: "Unknown room." };
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be an object." };
  }
  if (typeof body.text !== "string") {
    return { error: "Message text is required." };
  }
  const text = body.text.trim();
  if (text.length < 1 || text.length > 1000) {
    return { error: "Message text must be between 1 and 1000 characters." };
  }

  const rawMetadata = body.metadata ?? {};
  if (!rawMetadata || typeof rawMetadata !== "object" || Array.isArray(rawMetadata)) {
    return { error: "Metadata must be an object." };
  }
  const allowedFields = room.kind === "community"
    ? new Set(["evidenceUrl", "verificationStatus"])
    : new Set(["tag"]);
  if (Object.keys(rawMetadata).some((key) => !allowedFields.has(key))) {
    return { error: "Metadata contains unsupported fields for this room." };
  }

  const metadata = {};
  if (room.kind === "community") {
    if (rawMetadata.evidenceUrl !== undefined) {
      if (typeof rawMetadata.evidenceUrl !== "string" || rawMetadata.evidenceUrl.length > 2048) {
        return { error: "Evidence URL must be a valid HTTP(S) URL." };
      }
      let parsedUrl;
      try {
        parsedUrl = new URL(rawMetadata.evidenceUrl);
      } catch {
        return { error: "Evidence URL must be a valid HTTP(S) URL." };
      }
      if (!["http:", "https:"].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
        return { error: "Evidence URL must be a valid HTTP(S) URL." };
      }
      metadata.evidenceUrl = parsedUrl.toString();
    }

    const status = rawMetadata.verificationStatus ?? "pending";
    if (typeof status !== "string" || !COMMUNITY_STATUSES.has(status)) {
      return { error: "Verification status must be pending, verified, or disputed." };
    }
    metadata.verificationStatus = status;
  } else {
    const tag = rawMetadata.tag ?? "plan";
    if (typeof tag !== "string" || !TACTICAL_TAGS.has(tag)) {
      return { error: "Tag must be plan, update, or alert." };
    }
    metadata.tag = tag;
  }

  return { value: { text, metadata, room } };
}

export function parseMessageLimit(value) {
  if (value === undefined) return { value: 50 };
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return { error: "Limit must be an integer from 1 to 100." };
  }
  const limit = Number(value);
  if (limit < 1 || limit > 100) {
    return { error: "Limit must be an integer from 1 to 100." };
  }
  return { value: limit };
}
