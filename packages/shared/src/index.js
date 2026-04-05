export const MOODS = [
  "happy",
  "chill",
  "sad",
  "hype",
  "focused",
  "romantic",
  "nostalgic",
  "angry",
];

export const ROOM_THEMES = ["chill", "hype", "study"];

export const ROOM_STATUS = {
  ACTIVE: "active",
  ARCHIVED: "archived",
};

export const VOTE_TYPE = {
  UP: "upvote",
  DOWN: "downvote",
};

export const SOCKET_EVENTS = {
  ROOM_JOIN: "room:join",
  ROOM_LEAVE: "room:leave",
  ROOM_STATE: "room:state",
  MOOD_SUBMIT: "mood:submit",
  VOTE_SUBMIT: "vote:submit",
  QUEUE_UPDATED: "queue:updated",
  PRESENCE_UPDATED: "presence:updated",
};
