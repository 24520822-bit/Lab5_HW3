import { useEffect, useState } from "react";
import { apiRequest } from "./api";
import { getPusherClient } from "./pusher";

export function useRoomMessages(roomId, user) {
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!roomId || !user) {
      setMessages([]);
      return undefined;
    }

    let active = true;
    let channel;
    const client = getPusherClient();
    const handler = (message) => {
      if (!active || message.roomId !== roomId) return;
      setMessages((current) =>
        current.some((item) => item.id === message.id)
          ? current
          : [...current, message].sort(
              (left, right) => new Date(left.createdAt) - new Date(right.createdAt),
            ),
      );
    };

    setError("");
    apiRequest(`/api/rooms/${encodeURIComponent(roomId)}/messages`, user)
      .then((result) => {
        if (active) setMessages(result.messages);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });

    channel = client.subscribe(`private-room-${roomId}`);
    channel.bind("message:new", handler);

    return () => {
      active = false;
      if (channel) {
        channel.unbind("message:new", handler);
        client.unsubscribe(`private-room-${roomId}`);
      }
    };
  }, [roomId, user]);

  return { messages, setMessages, error, setError };
}
