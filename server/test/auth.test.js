import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import { once } from "node:events";
import { AUTH_ERROR } from "../src/constants.js";
import { createAuthMiddleware } from "../src/auth.js";

async function requestWithAuthorization(authorization, verifyIdToken) {
  const app = express();
  app.get("/protected", createAuthMiddleware(verifyIdToken), (_request, response) => {
    response.json({ ok: true });
  });
  const server = createServer(app);
  server.listen(0);
  await once(server, "listening");
  const { port } = server.address();
  try {
    return await fetch(`http://127.0.0.1:${port}/protected`, {
      headers: authorization ? { Authorization: authorization } : {},
    });
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("missing Firebase token returns the exact 401 JSON error", async () => {
  const response = await requestWithAuthorization("", async () => {
    throw new Error("Verifier must not run without a token.");
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: AUTH_ERROR });
});

test("invalid Firebase token returns the exact 401 JSON error", async () => {
  const response = await requestWithAuthorization("Bearer invalid", async () => {
    throw new Error("Invalid token.");
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: AUTH_ERROR });
});
