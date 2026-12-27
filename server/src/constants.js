export const ROOM_DEFINITIONS = Object.freeze([
  Object.freeze({
    slug: "community-appeal-hub",
    name: "Community Appeal Hub",
    kind: "community",
  }),
  Object.freeze({
    slug: "hen-ho-nhung-khong-yeu",
    name: "Hẹn hò nhưng không yêu",
    kind: "tactical",
  }),
]);

export const ALLOWED_ROOM_IDS = Object.freeze(ROOM_DEFINITIONS.map((room) => room.slug));
export const MESSAGE_EVENT = "message:new";
export const AUTH_ERROR = "Unauthorized: invalid or missing Firebase token";
