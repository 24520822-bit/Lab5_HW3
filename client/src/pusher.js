import Pusher from "pusher-js";
import { auth } from "./firebase";

let pusherClient;

export function getPusherClient() {
  if (!pusherClient) {
    const key = import.meta.env.VITE_PUSHER_KEY;
    const cluster = import.meta.env.VITE_PUSHER_CLUSTER;
    if (!key || !cluster) {
      throw new Error("Realtime chat is not configured. Set the Pusher client environment values.");
    }
    const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
    pusherClient = new Pusher(key, {
      cluster,
      channelAuthorization: {
        customHandler: async ({ socketId, channelName }, callback) => {
          try {
            const user = auth.currentUser;
            if (!user) throw new Error("Sign in is required to connect to realtime chat.");
            const response = await fetch(`${apiBaseUrl}/api/pusher/auth`, {
              method: "POST",
              headers: {
                Accept: "application/json",
                "Content-Type": "application/json",
                Authorization: `Bearer ${await user.getIdToken()}`,
              },
              body: JSON.stringify({ socket_id: socketId, channel_name: channelName }),
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
              throw new Error(result.error || `Realtime authorization failed (${response.status}).`);
            }
            callback(null, result);
          } catch (error) {
            callback(error instanceof Error ? error : new Error("Realtime authorization failed."), null);
          }
        },
      },
    });
  }
  return pusherClient;
}
