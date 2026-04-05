import { MOODS } from "@moodroom/shared";
import { generateRoomCode } from "../utils/roomCode.js";

const roomsById = new Map();
const roomIdByCode = new Map();
const TRACK_HISTORY_REPEAT_WINDOW = 180;

const moodWeights = {
  happy: 75,
  chill: 50,
  sad: 25,
  hype: 90,
  focused: 65,
  romantic: 55,
  nostalgic: 45,
  angry: 95,
};

function aggregateVibe(moodsMap) {
  const counts = Object.fromEntries(MOODS.map((mood) => [mood, 0]));
  const values = Object.values(moodsMap || {});

  values.forEach((entry) => {
    if (entry?.mood && counts[entry.mood] !== undefined) {
      counts[entry.mood] += 1;
    }
  });

  let dominantMood = "chill";
  let maxCount = -1;

  MOODS.forEach((mood) => {
    if (counts[mood] > maxCount) {
      maxCount = counts[mood];
      dominantMood = mood;
    }
  });

  const total = values.length;
  const energy =
    total === 0
      ? 50
      : Math.round(
          values.reduce((sum, entry) => sum + (moodWeights[entry.mood] || 50), 0) /
            total,
        );

  return {
    dominantMood,
    energy,
    counts,
  };
}

function normalizeTrack(track) {
  return {
    id: track.id,
    name: track.name,
    artist: track.artist,
    languageHint: String(track.languageHint || "").trim().toLowerCase(),
    durationMs: Number(track.durationMs) || 0,
    uri: track.uri || "",
    albumImage: track.albumImage || "",
    previewUrl: track.previewUrl || "",
    spotifyUrl: track.spotifyUrl || "",
    votesByUser: track.votesByUser || {},
    voteScore: track.voteScore || 0,
    addedAt: track.addedAt || new Date().toISOString(),
  };
}

function computeCurrentTrack(room) {
  const track = room.queue.find((item) => item.id === room.playback.currentTrackId);
  if (track) {
    return track;
  }

  return room.queue[0] || null;
}

function getTrackDurationMs(room) {
  const currentTrack = computeCurrentTrack(room);
  return Number(currentTrack?.durationMs) || 0;
}

function computePlaybackPositionMs(room) {
  const basePosition = Number(room.playback.positionMs) || 0;
  if (!room.playback.isPlaying || !room.playback.startedAt) {
    return Math.max(0, Math.round(basePosition));
  }

  const elapsed = Date.now() - new Date(room.playback.startedAt).getTime();
  const livePosition = Math.max(0, Math.round(basePosition + elapsed));
  const durationMs = getTrackDurationMs(room);

  if (!durationMs) {
    return livePosition;
  }

  return Math.min(livePosition, durationMs);
}

function weightedTrackPick(tracks) {
  if (!tracks.length) {
    return null;
  }

  const weighted = tracks.map((track) => {
    const score = Number(track.voteScore) || 0;
    return {
      track,
      weight: Math.max(0.2, score + 2),
    };
  });

  const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  let threshold = Math.random() * total;

  for (const entry of weighted) {
    threshold -= entry.weight;
    if (threshold <= 0) {
      return entry.track;
    }
  }

  return weighted[weighted.length - 1].track;
}

function ensureParticipant(room, userName) {
  if (!room.participants.includes(userName)) {
    room.participants.push(userName);
  }
}

function touchRoom(room) {
  room.updatedAt = new Date().toISOString();
  room.playback.updatedAt = room.updatedAt;
}

export function toPublicRoom(room) {
  if (!room) {
    return null;
  }

  const currentTrack = computeCurrentTrack(room);
  const positionMs = computePlaybackPositionMs(room);

  return {
    id: room.id,
    code: room.code,
    name: room.name,
    theme: room.theme,
    hostUser: room.hostUser,
    hostUserId: room.hostUserId,
    participants: room.participants,
    moodsByUser: room.moodsByUser,
    vibe: room.vibe,
    playback: {
      ...room.playback,
      currentTrack,
      positionMs,
      durationMs: Number(currentTrack?.durationMs) || 0,
    },
    queue: room.queue,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

export function createRoom({
  name,
  theme,
  hostUser,
  hostUserId,
  hostSpotifyAccessToken,
  hostSpotifyRefreshToken,
  hostSpotifyTokenExpiresAt,
}) {
  const id = crypto.randomUUID();

  let code = generateRoomCode();
  while (roomIdByCode.has(code)) {
    code = generateRoomCode();
  }

  const room = {
    id,
    code,
    name,
    theme,
    hostUser,
    hostUserId: hostUserId || "",
    hostSpotifyAccessToken: hostSpotifyAccessToken || "",
    hostSpotifyRefreshToken: hostSpotifyRefreshToken || "",
    hostSpotifyTokenExpiresAt: hostSpotifyTokenExpiresAt || 0,
    hostSpotifyDeviceId: "",
    participants: [hostUser],
    moodsByUser: {},
    vibe: aggregateVibe({}),
    playback: {
      isPlaying: false,
      volume: 70,
      currentTrackId: "",
      positionMs: 0,
      startedAt: "",
      updatedAt: new Date().toISOString(),
    },
    queue: [],
    trackHistoryIds: [],
    languageHistoryCounts: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  roomsById.set(id, room);
  roomIdByCode.set(code, id);

  return room;
}

export function getRoomById(roomId) {
  return roomsById.get(roomId) || null;
}

export function getRoomByCode(code) {
  const roomId = roomIdByCode.get(code);
  if (!roomId) {
    return null;
  }

  return getRoomById(roomId);
}

export function joinRoom({ code, userName }) {
  const room = getRoomByCode(code);
  if (!room) {
    return null;
  }

  ensureParticipant(room, userName);
  touchRoom(room);

  return room;
}

export function leaveRoom({ roomId, userName }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  room.participants = room.participants.filter((participant) => participant !== userName);

  delete room.moodsByUser[userName];
  room.vibe = aggregateVibe(room.moodsByUser);
  touchRoom(room);

  return room;
}

export function updateRoomSettings({ roomId, actorUserId, name, theme }) {
  const room = getRoomById(roomId);
  if (!room) {
    return { room: null, error: "Room not found" };
  }

  if (room.hostUserId && actorUserId !== room.hostUserId) {
    return { room: null, error: "Only the host can update room settings" };
  }

  if (typeof name === "string" && name.trim()) {
    room.name = name.trim();
  }

  if (typeof theme === "string" && theme.trim()) {
    room.theme = theme.trim().toLowerCase();
  }

  touchRoom(room);
  return { room };
}

export function submitMood({ roomId, userName, mood, text }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  ensureParticipant(room, userName);
  room.moodsByUser[userName] = {
    mood,
    text,
    updatedAt: new Date().toISOString(),
  };

  room.vibe = aggregateVibe(room.moodsByUser);
  touchRoom(room);

  return room;
}

export function setHostPlaybackDevice({ roomId, actorUserId, deviceId }) {
  const room = getRoomById(roomId);
  if (!room) {
    return { room: null, error: "Room not found" };
  }

  if (room.hostUserId && actorUserId !== room.hostUserId && room.hostSpotifyDeviceId) {
    return { room: null, error: "Only host can register playback device" };
  }

  room.hostSpotifyDeviceId = deviceId;
  touchRoom(room);

  return { room };
}

export function syncRoomHostSpotifySession({
  roomId,
  accessToken,
  refreshToken,
  tokenExpiresAt,
}) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  room.hostSpotifyAccessToken = accessToken || room.hostSpotifyAccessToken;
  room.hostSpotifyRefreshToken = refreshToken || room.hostSpotifyRefreshToken;
  room.hostSpotifyTokenExpiresAt = Number(tokenExpiresAt) || room.hostSpotifyTokenExpiresAt;
  touchRoom(room);

  return room;
}

export function addTrackToQueue({ roomId, track, allowHistoryRepeat = false }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  const nextTrackId = String(track?.id || "").trim();
  if (!nextTrackId) {
    return room;
  }

  if (!Array.isArray(room.trackHistoryIds)) {
    room.trackHistoryIds = [];
  }

  if (!room.languageHistoryCounts || typeof room.languageHistoryCounts !== "object") {
    room.languageHistoryCounts = {};
  }

  const currentTrackId = room.playback.currentTrackId || room.queue[0]?.id || "";
  const existing = room.queue.find((item) => item.id === nextTrackId);
  const recentHistory = room.trackHistoryIds.slice(-TRACK_HISTORY_REPEAT_WINDOW);
  const wasSeenBefore = recentHistory.includes(nextTrackId);
  if (nextTrackId === currentTrackId || existing || (!allowHistoryRepeat && wasSeenBefore)) {
    touchRoom(room);
    return room;
  }

  const normalizedTrack = normalizeTrack(track);
  room.queue.push(normalizedTrack);
  room.trackHistoryIds.push(nextTrackId);

  const languageBucket = String(normalizedTrack.languageHint || "global").trim().toLowerCase() || "global";
  room.languageHistoryCounts[languageBucket] = Number(room.languageHistoryCounts[languageBucket] || 0) + 1;

  if (!room.playback.currentTrackId) {
    room.playback.currentTrackId = nextTrackId;
    room.playback.positionMs = 0;
    room.playback.startedAt = "";
  }

  touchRoom(room);
  return room;
}

export function removeTrackFromQueue({ roomId, actorName, trackId }) {
  const room = getRoomById(roomId);
  if (!room) {
    return { room: null, error: "Room not found" };
  }

  const normalizedTrackId = String(trackId || "").trim();
  if (!normalizedTrackId) {
    return { room, error: "Track not found", removedCurrentTrack: false };
  }

  ensureParticipant(room, actorName || "listener");

  const currentTrackId = room.playback.currentTrackId || room.queue[0]?.id || "";
  const removeIndex = room.queue.findIndex((item) => item.id === normalizedTrackId);
  if (removeIndex < 0) {
    return { room, error: "Track not found", removedCurrentTrack: false };
  }

  const removedCurrentTrack = currentTrackId === normalizedTrackId;
  room.queue.splice(removeIndex, 1);

  if (removedCurrentTrack) {
    const nextTrack = room.queue[0] || null;
    room.playback.currentTrackId = nextTrack?.id || "";
    room.playback.positionMs = 0;

    if (!nextTrack) {
      room.playback.isPlaying = false;
      room.playback.startedAt = "";
    }
  }

  touchRoom(room);

  return {
    room,
    removedCurrentTrack,
    removedTrackId: normalizedTrackId,
  };
}

export function setPlaybackState({ roomId, actorName, isPlaying, volume, trackId }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  ensureParticipant(room, actorName);

  const previousTrackId = room.playback.currentTrackId;
  const livePosition = computePlaybackPositionMs(room);

  if (typeof isPlaying === "boolean") {
    room.playback.isPlaying = isPlaying;
  }

  if (typeof volume === "number") {
    room.playback.volume = Math.max(0, Math.min(100, Math.round(volume)));
  }

  if (trackId) {
    const trackIndex = room.queue.findIndex((item) => item.id === trackId);
    const track = trackIndex >= 0 ? room.queue[trackIndex] : null;
    if (track) {
      room.playback.currentTrackId = track.id;
      // Keep current track at queue top so "next" can reliably shift the queue.
      if (trackIndex > 0) {
        room.queue.splice(trackIndex, 1);
        room.queue.unshift(track);
      }
    }
  }

  if (!room.playback.currentTrackId && room.queue[0]) {
    room.playback.currentTrackId = room.queue[0].id;
  }

  const trackChanged = previousTrackId !== room.playback.currentTrackId;
  if (trackChanged) {
    room.playback.positionMs = 0;
  } else {
    room.playback.positionMs = livePosition;
  }

  if (typeof isPlaying === "boolean") {
    if (isPlaying) {
      room.playback.startedAt = new Date().toISOString();
    } else {
      room.playback.startedAt = "";
    }
  }

  touchRoom(room);
  return room;
}

export function advanceToNextTrack({ roomId, actorName, autoPlay = true }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  ensureParticipant(room, actorName);
  if (!room.queue.length) {
    return room;
  }

  const currentTrackId = room.playback.currentTrackId || room.queue[0]?.id || "";
  const currentIndex = room.queue.findIndex((track) => track.id === currentTrackId);

  if (currentIndex >= 0) {
    room.queue.splice(currentIndex, 1);
  } else {
    room.queue.shift();
  }

  const nextTrack = room.queue[0] || null;
  room.playback.currentTrackId = nextTrack?.id || "";
  room.playback.positionMs = 0;
  room.playback.isPlaying = Boolean(autoPlay && nextTrack);
  room.playback.startedAt = room.playback.isPlaying ? new Date().toISOString() : "";

  touchRoom(room);
  return room;
}

export function voteTrack({ roomId, actorName, trackId, vote }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  ensureParticipant(room, actorName);
  const track = room.queue.find((item) => item.id === trackId);
  if (!track) {
    return room;
  }

  const previousVote = track.votesByUser[actorName] || 0;
  const nextVote = vote === "drop" ? -1 : 1;
  track.votesByUser[actorName] = nextVote;
  track.voteScore += nextVote - previousVote;

  const currentTrackId = room.playback.currentTrackId || room.queue[0]?.id || "";
  const currentTrack = room.queue.find((item) => item.id === currentTrackId) || null;
  const upcoming = room.queue
    .filter((item) => item.id !== currentTrackId)
    .sort((a, b) => b.voteScore - a.voteScore);

  room.queue = currentTrack ? [currentTrack, ...upcoming] : upcoming;
  if (!room.playback.currentTrackId && room.queue[0]) {
    room.playback.currentTrackId = room.queue[0].id;
  }

  touchRoom(room);

  return room;
}
