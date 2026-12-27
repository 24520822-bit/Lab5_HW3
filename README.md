# Homework 3: Multi-room chat

A React/Vite client and Express 5 API for two authenticated realtime rooms. Firebase Authentication provides Google sign-in and Firebase ID tokens; MongoDB stores messages; Pusher broadcasts sanitized new-message events.

## Requirements

- Node.js 22.24 or newer and npm
- A Firebase project with Google as an enabled sign-in provider
- A MongoDB deployment with Change Streams enabled (a replica set or Atlas cluster)
- A Pusher Channels application
- Server-side Google Application Default Credentials authorized for Firebase Authentication

No service credentials are included in this repository. Do not commit `.env` files, service-account keys, or other credentials.

## Local setup

1. Install dependencies from the repository root:

   ```sh
   npm install
   ```

2. Copy `client/.env.example` to `client/.env.local` and fill in the Firebase web app values and public Pusher key/cluster. Set `VITE_API_BASE_URL` to `http://localhost:3001`.
3. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, `FIREBASE_PROJECT_ID`, and the Pusher server settings. Set `CLIENT_ORIGIN` to `http://localhost:5173`.
4. Ensure the credentials used by Application Default Credentials have access to verify Firebase ID tokens. For local development, use your organization's approved ADC flow; never store the credential file in this repository.
5. Start both applications:

   ```sh
   npm run dev
   ```

   The Vite client is at `http://localhost:5173`; the API listens on port `3001` by default.
6. Run server tests and build the client:

   ```sh
   npm test
   npm run build
   ```

## Environment variables

### Client

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL for the Express API |
| `VITE_FIREBASE_API_KEY` | Firebase web app API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Authentication domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |
| `VITE_PUSHER_KEY` | Pusher public application key |
| `VITE_PUSHER_CLUSTER` | Pusher cluster |

### Server

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port (default `3001`) |
| `CLIENT_ORIGIN` | Allowed browser origin (default `http://localhost:5173`) |
| `MONGODB_URI` | MongoDB connection URI |
| `MONGODB_DB` | Database name (default `homework3`) |
| `FIREBASE_PROJECT_ID` | Firebase project used to verify ID tokens |
| `PUSHER_APP_ID` | Pusher application ID |
| `PUSHER_KEY` | Pusher server application key |
| `PUSHER_SECRET` | Pusher server secret |
| `PUSHER_CLUSTER` | Pusher cluster |

## API

- `GET /api/health` is public and reports whether the MongoDB Change Stream is active.
- All other `/api` endpoints require `Authorization: Bearer <Firebase ID token>`.
- `GET /api/rooms` returns the two configured rooms.
- `GET /api/rooms/:roomId/messages?limit=50` returns up to 100 messages in ascending creation order.
- `POST /api/rooms/:roomId/messages` accepts `{ "text": "...", "metadata": {...} }`.

Message text is trimmed and must contain 1–1000 characters. For `community-appeal-hub`, metadata may contain an HTTP(S) `evidenceUrl` and/or `verificationStatus` (`pending`, `verified`, or `disputed`). For `hen-ho-nhung-khong-yeu`, metadata may contain a `tag` (`plan`, `update`, or `alert`). The API rejects unknown room slugs and invalid metadata.

## Deployment

Deploy the client as a static Vite build and the server as a Node.js 22.24+ service. Configure the client environment values at build time and the server values in the hosting provider's secret/environment manager. Set `VITE_API_BASE_URL` to the deployed API origin and `CLIENT_ORIGIN` to the deployed client origin. Configure Firebase Google sign-in authorized domains, MongoDB network access/Change Streams, and matching Pusher Channels credentials for the deployment. Provide server Application Default Credentials through the hosting platform's supported identity mechanism; do not bake credentials into an image or repository.

The server creates the room and message indexes at startup. Deployments should expose `/api/health` as their health check and allow graceful termination so the server can close its Change Stream, MongoDB client, and HTTP listener.

## Accessibility and responsive layout

The UI provides labeled controls, keyboard-operable room navigation and message submission, visible focus styles, live message announcements, and an overlay room drawer with Escape handling and focus restoration. The layout switches at a 600px CSS container query breakpoint.
