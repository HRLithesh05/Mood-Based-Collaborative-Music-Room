import { MOODS } from "@new/shared";
import { TRACKS_BY_MOOD, allTracks } from "./musicLibrary.js";

const roomsById = new Map();
const roomIdByCode = new Map();

const moodWeights = {
  happy: 80,
  chill: 50,
  sad: 25,
  hype: 90,
  focused: 65,
};

function randomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function ensureUniqueCode() {
  let code = randomCode();
  while (roomIdByCode.has(code)) {
    code = randomCode();
  }
  return code;
}

function aggregateVibe(moodsByUser) {
  const counts = Object.fromEntries(MOODS.map((m) => [m, 0]));
  const values = Object.values(moodsByUser || {});

  for (const value of values) {
    if (value?.mood && counts[value.mood] !== undefined) {
      counts[value.mood] += 1;
    }
  }

  let dominantMood = "chill";
  let maxCount = -1;
  for (const mood of MOODS) {
    if (counts[mood] > maxCount) {
      maxCount = counts[mood];
      dominantMood = mood;
    }
  }

  const total = values.length;
  const energy =
    total === 0
      ? 50
      : Math.round(
          values.reduce((sum, entry) => sum + (moodWeights[entry.mood] || 50), 0) / total,
        );

  return { dominantMood, counts, energy };
}

function nowIso() {
  return new Date().toISOString();
}

function touchRoom(room) {
  room.updatedAt = nowIso();
  room.playback.updatedAt = room.updatedAt;
}

function normalizeTrack(track) {
  return {
    id: String(track.id),
    name: String(track.name),
    artist: String(track.artist),
    durationMs: Number(track.durationMs) || 180000,
    previewUrl: String(track.previewUrl || ""),
    spotifyUrl: String(track.spotifyUrl || ""),
    votesByUser: track.votesByUser || {},
    voteScore: Number(track.voteScore) || 0,
    addedAt: track.addedAt || nowIso(),
  };
}

function ensureParticipant(room, userName) {
  const safe = String(userName || "guest").trim();
  if (!safe) {
    return;
  }
  if (!room.participants.includes(safe)) {
    room.participants.push(safe);
  }
}

function computeCurrentTrack(room) {
  const targetId = room.playback.currentTrackId;
  return room.queue.find((t) => t.id === targetId) || room.queue[0] || null;
}

function getDuration(room) {
  const current = computeCurrentTrack(room);
  return Number(current?.durationMs) || 0;
}

function computePosition(room) {
  const base = Number(room.playback.positionMs) || 0;
  if (!room.playback.isPlaying || !room.playback.startedAt) {
    return base;
  }

  const elapsed = Date.now() - new Date(room.playback.startedAt).getTime();
  const duration = getDuration(room);
  const live = Math.max(0, Math.round(base + elapsed));
  return duration ? Math.min(duration, live) : live;
}

export function toPublicRoom(room) {
  const currentTrack = computeCurrentTrack(room);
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
    queue: room.queue,
    playback: {
      ...room.playback,
      currentTrack,
      positionMs: computePosition(room),
      durationMs: Number(currentTrack?.durationMs) || 0,
    },
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

export function createRoom({ name, theme, hostUser, hostUserId }) {
  const id = crypto.randomUUID();
  const code = ensureUniqueCode();
  const room = {
    id,
    code,
    name,
    theme,
    hostUser,
    hostUserId,
    participants: [hostUser],
    moodsByUser: {},
    vibe: aggregateVibe({}),
    queue: [],
    playback: {
      isPlaying: false,
      currentTrackId: "",
      positionMs: 0,
      volume: 70,
      startedAt: "",
      updatedAt: nowIso(),
    },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  roomsById.set(id, room);
  roomIdByCode.set(code, id);
  return room;
}

export function getRoomById(roomId) {
  return roomsById.get(roomId) || null;
}

export function joinRoom({ code, userName }) {
  const roomId = roomIdByCode.get(String(code || "").toUpperCase());
  if (!roomId) {
    return null;
  }

  const room = roomsById.get(roomId);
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

  room.participants = room.participants.filter((name) => name !== userName);
  delete room.moodsByUser[userName];
  room.vibe = aggregateVibe(room.moodsByUser);

  if (room.participants.length === 0) {
    roomsById.delete(room.id);
    roomIdByCode.delete(room.code);
    return null;
  }

  touchRoom(room);
  return room;
}

export function submitMood({ roomId, userName, mood, text }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  ensureParticipant(room, userName);
  room.moodsByUser[userName] = {
    mood,
    text: String(text || ""),
    updatedAt: nowIso(),
  };
  room.vibe = aggregateVibe(room.moodsByUser);
  touchRoom(room);
  return room;
}

export function setPlaybackState({ roomId, isPlaying, volume, trackId }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  const currentPosition = computePosition(room);

  if (typeof volume === "number") {
    room.playback.volume = Math.max(0, Math.min(100, Math.round(volume)));
  }

  if (trackId) {
    const found = room.queue.find((track) => track.id === trackId);
    if (found) {
      room.playback.currentTrackId = found.id;
      room.playback.positionMs = 0;
    }
  }

  if (!room.playback.currentTrackId && room.queue[0]) {
    room.playback.currentTrackId = room.queue[0].id;
    room.playback.positionMs = 0;
  }

  if (typeof isPlaying === "boolean") {
    room.playback.isPlaying = isPlaying;
    if (isPlaying) {
      room.playback.startedAt = nowIso();
    } else {
      room.playback.startedAt = "";
      room.playback.positionMs = currentPosition;
    }
  }

  touchRoom(room);
  return room;
}

export function addTrackToQueue({ roomId, track }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  const next = normalizeTrack(track);
  if (room.queue.some((item) => item.id === next.id)) {
    return room;
  }

  room.queue.push(next);
  if (!room.playback.currentTrackId) {
    room.playback.currentTrackId = next.id;
  }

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

  const previous = Number(track.votesByUser[actorName] || 0);
  const next = vote === "drop" ? -1 : 1;
  track.votesByUser[actorName] = next;
  track.voteScore += next - previous;

  const currentId = room.playback.currentTrackId;
  const current = room.queue.find((item) => item.id === currentId) || null;
  const upcoming = room.queue
    .filter((item) => item.id !== currentId)
    .sort((a, b) => Number(b.voteScore) - Number(a.voteScore));

  room.queue = current ? [current, ...upcoming] : upcoming;
  touchRoom(room);
  return room;
}

export function nextTrack({ roomId }) {
  const room = getRoomById(roomId);
  if (!room) {
    return null;
  }

  if (!room.queue.length) {
    return room;
  }

  const currentId = room.playback.currentTrackId || room.queue[0].id;
  const index = room.queue.findIndex((item) => item.id === currentId);

  if (index >= 0) {
    room.queue.splice(index, 1);
  } else {
    room.queue.shift();
  }

  const next = room.queue[0] || null;
  room.playback.currentTrackId = next?.id || "";
  room.playback.positionMs = 0;
  room.playback.isPlaying = Boolean(next);
  room.playback.startedAt = next ? nowIso() : "";
  touchRoom(room);
  return room;
}

export function getRecommendedTracks(room, { strategy = "mood", query = "", count = 3 } = {}) {
  const safeCount = Math.max(1, Math.min(10, Number(count) || 3));
  let source = [];

  if (strategy === "search") {
    const q = String(query || "").toLowerCase();
    source = allTracks().filter(
      (track) =>
        track.name.toLowerCase().includes(q) || track.artist.toLowerCase().includes(q),
    );
  } else {
    const mood = room?.vibe?.dominantMood || room?.theme || "chill";
    source = TRACKS_BY_MOOD[mood] || TRACKS_BY_MOOD.chill;
  }

  const existing = new Set((room?.queue || []).map((track) => track.id));
  const fresh = source.filter((track) => !existing.has(track.id));
  return fresh.slice(0, safeCount).map((track) => normalizeTrack(track));
}
