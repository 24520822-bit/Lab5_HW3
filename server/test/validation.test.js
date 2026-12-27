import test from "node:test";
import assert from "node:assert/strict";
import { parseMessageLimit, validateMessageInput } from "../src/validation.js";

test("validates and trims message text", () => {
  const result = validateMessageInput("community-appeal-hub", { text: "  Hello  " });
  assert.equal(result.value.text, "Hello");
  assert.deepEqual(result.value.metadata, { verificationStatus: "pending" });
});

test("rejects empty and overlong text", () => {
  assert.match(validateMessageInput("community-appeal-hub", { text: "  " }).error, /between 1 and 1000/);
  assert.match(validateMessageInput("community-appeal-hub", { text: "x".repeat(1001) }).error, /between 1 and 1000/);
});

test("rejects unknown rooms and room-incompatible metadata", () => {
  assert.equal(validateMessageInput("not-a-room", { text: "Hello" }).error, "Unknown room.");
  assert.match(
    validateMessageInput("hen-ho-nhung-khong-yeu", { text: "Hello", metadata: { evidenceUrl: "https://example.com" } }).error,
    /unsupported fields/,
  );
  assert.match(
    validateMessageInput("hen-ho-nhung-khong-yeu", { text: "Hello", metadata: { tag: "other" } }).error,
    /Tag must be/,
  );
});

test("accepts only valid HTTP(S) evidence URLs", () => {
  const valid = validateMessageInput("community-appeal-hub", {
    text: "Review this",
    metadata: { evidenceUrl: "https://example.com/evidence", verificationStatus: "verified" },
  });
  assert.equal(valid.value.metadata.evidenceUrl, "https://example.com/evidence");
  for (const evidenceUrl of ["javascript:alert(1)", "ftp://example.com/file", "not a url"]) {
    assert.match(
      validateMessageInput("community-appeal-hub", { text: "Review", metadata: { evidenceUrl } }).error,
      /HTTP\(S\) URL/,
    );
  }
});

test("message limit defaults to 50 and caps accepted values at 100", () => {
  assert.deepEqual(parseMessageLimit(undefined), { value: 50 });
  assert.deepEqual(parseMessageLimit("100"), { value: 100 });
  assert.ok(parseMessageLimit("101").error);
  assert.ok(parseMessageLimit("many").error);
});
