import express from "express";
import { z } from "zod";
import { SOCKET_EVENTS } from "@new/shared";
import {
  addTrackToQueue,
  getRecommendedTracks,
  getRoomById,
  nextTrack,
  setPlaybackState,
  toPublicRoom,
  voteTrack,
} from "../store.js";

const router = express.Router();

const volumeSchema = z.object({
  volume: z.number().min(0).max(100),
});

const playSchema = z.object({
  trackId: z.string().min(1).optional(),
});

const voteSchema = z.object({
  trackId: z.string().min(1),
  vote: z.enum(["dope", "drop"]),
});

const queueAddSchema = z.object({
  strategy: z.enum(["mood", "auto"]).optional(),
  count: z.number().int().min(1).max(10).optional(),
});

const queueSearchSchema = z.object({
  query: z.string().min(2).max(120),
});

const queueLinkSchema = z.object({
  spotifyUrl: z.string().min(8).max(400),
});

function isHost(room, userId) {
  return Boolean(room?.hostUserId && userId === room.hostUserId);
}

function emitRoomState(req, room, reason) {
  const io = req.app.locals.io;
  if (!io || !room) {
    return;
  }

  io.to(room.id).emit(SOCKET_EVENTS.ROOM_STATE, {
    room: toPublicRoom(room),
    reason,
  });
}

function ensureHost(req, res, room) {
  if (!room) {
    res.status(404).json({ ok: false, message: "Room not found" });
    return false;
  }

  if (!isHost(room, req.user.sub)) {
    res.status(403).json({ ok: false, message: "Only host can control playback" });
    return false;
  }

  return true;
}

router.get("/:roomId/current-track", (req, res) => {
  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const publicRoom = toPublicRoom(room);
  return res.status(200).json({
    ok: true,
    track: publicRoom.playback.currentTrack,
    isPlaying: publicRoom.playback.isPlaying,
    progress: publicRoom.playback.positionMs,
    duration: publicRoom.playback.durationMs,
  });
});

router.post("/:roomId/play", (req, res) => {
  const parsed = playSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = getRoomById(req.params.roomId);
  if (!ensureHost(req, res, room)) {
    return;
  }

  const updated = setPlaybackState({
    roomId: req.params.roomId,
    isPlaying: true,
    trackId: parsed.data.trackId,
  });

  emitRoomState(req, updated, "playback-play");
  return res.status(200).json({ ok: true, room: toPublicRoom(updated) });
});

router.post("/:roomId/pause", (req, res) => {
  const room = getRoomById(req.params.roomId);
  if (!ensureHost(req, res, room)) {
    return;
  }

  const updated = setPlaybackState({ roomId: req.params.roomId, isPlaying: false });
  emitRoomState(req, updated, "playback-pause");
  return res.status(200).json({ ok: true, room: toPublicRoom(updated) });
});

router.post("/:roomId/next", (req, res) => {
  const room = getRoomById(req.params.roomId);
  if (!ensureHost(req, res, room)) {
    return;
  }

  const updated = nextTrack({ roomId: req.params.roomId });
  emitRoomState(req, updated, "playback-next");
  return res.status(200).json({ ok: true, room: toPublicRoom(updated) });
});

router.post("/:roomId/volume", (req, res) => {
  const parsed = volumeSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = getRoomById(req.params.roomId);
  if (!ensureHost(req, res, room)) {
    return;
  }

  const updated = setPlaybackState({
    roomId: req.params.roomId,
    volume: parsed.data.volume,
  });
  emitRoomState(req, updated, "playback-volume");
  return res.status(200).json({ ok: true, room: toPublicRoom(updated) });
});

router.post("/:roomId/vote", (req, res) => {
  const parsed = voteSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const updated = voteTrack({
    roomId: req.params.roomId,
    actorName: req.user.displayName,
    trackId: parsed.data.trackId,
    vote: parsed.data.vote,
  });

  if (!updated) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  emitRoomState(req, updated, "queue-vote");
  return res.status(200).json({ ok: true, room: toPublicRoom(updated) });
});

router.post("/:roomId/queue/add", (req, res) => {
  const parsed = queueAddSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const tracks = getRecommendedTracks(room, {
    strategy: parsed.data.strategy === "auto" ? "mood" : parsed.data.strategy,
    count: parsed.data.count || 3,
  });

  for (const track of tracks) {
    addTrackToQueue({ roomId: req.params.roomId, track });
  }

  const updated = getRoomById(req.params.roomId);
  emitRoomState(req, updated, "queue-add-mood");
  return res.status(200).json({ ok: true, addedCount: tracks.length, tracks, room: toPublicRoom(updated) });
});

router.post("/:roomId/queue/add-search", (req, res) => {
  const parsed = queueSearchSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const [track] = getRecommendedTracks(room, {
    strategy: "search",
    query: parsed.data.query,
    count: 1,
  });

  if (!track) {
    return res.status(404).json({ ok: false, message: "No matching track found" });
  }

  addTrackToQueue({ roomId: req.params.roomId, track });
  const updated = getRoomById(req.params.roomId);
  emitRoomState(req, updated, "queue-add-search");
  return res.status(200).json({ ok: true, track, room: toPublicRoom(updated) });
});

router.post("/:roomId/queue/add-link", (req, res) => {
  const parsed = queueLinkSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const token = parsed.data.spotifyUrl.slice(-8).replace(/[^a-zA-Z0-9]/g, "") || "link001";
  const track = {
    id: `link-${token}`,
    name: "Linked Track",
    artist: "External Source",
    durationMs: 200000,
    spotifyUrl: parsed.data.spotifyUrl,
  };

  addTrackToQueue({ roomId: req.params.roomId, track });
  const updated = getRoomById(req.params.roomId);
  emitRoomState(req, updated, "queue-add-link");
  return res.status(200).json({ ok: true, track, room: toPublicRoom(updated) });
});

export default router;
