import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeMessage } from "../src/realtime.js";

test("sanitizes message payloads and excludes private or unsupported fields", () => {
  const result = sanitizeMessage({
    _id: "message-id",
    roomId: "community-appeal-hub",
    text: "A message",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    metadata: {
      evidenceUrl: "https://example.com/evidence",
      verificationStatus: "pending",
      privateNote: "do not publish",
    },
    sender: { uid: "private-firebase-id", displayName: "A member", email: "private@example.com" },
    internalFlag: true,
  });

  assert.deepEqual(result, {
    id: "message-id",
    roomId: "community-appeal-hub",
    text: "A message",
    createdAt: "2026-01-01T00:00:00.000Z",
    metadata: {
      evidenceUrl: "https://example.com/evidence",
      verificationStatus: "pending",
    },
    sender: { displayName: "A member" },
  });
  assert.equal(sanitizeMessage({ roomId: "unapproved", createdAt: new Date() }), null);
});
