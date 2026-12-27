import { AUTH_ERROR } from "./constants.js";

export function createAuthMiddleware(verifyIdToken) {
  return async function requireFirebaseToken(request, response, next) {
    const authorization = request.get("authorization") || "";
    const match = /^Bearer\s+(.+)$/i.exec(authorization);
    if (!match) {
      response.status(401).json({ error: AUTH_ERROR });
      return;
    }

    try {
      const decodedToken = await verifyIdToken(match[1]);
      if (!decodedToken?.uid) throw new Error("Token did not contain a user ID.");
      request.user = {
        uid: decodedToken.uid,
        displayName: typeof decodedToken.name === "string" ? decodedToken.name.slice(0, 120) : "",
      };
      next();
    } catch {
      response.status(401).json({ error: AUTH_ERROR });
    }
  };
}
