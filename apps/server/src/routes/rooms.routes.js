import { z } from "zod";
import express from "express";
import { SOCKET_EVENTS } from "@moodroom/shared";
import {
  createRoom,
  getRoomById,
  joinRoom,
  leaveRoom,
  toPublicRoom,
  updateRoomSettings,
} from "../data/store.js";
import { ensureFreshSpotifySessionForUser } from "../utils/spotify.js";

const router = express.Router();

const createRoomSchema = z.object({
  name: z.string().min(2).max(80),
  theme: z.enum(["chill", "hype", "study"]),
  hostUser: z.string().min(2).max(40).optional(),
});

const joinSchema = z.object({
  code: z.string().length(6),
  userName: z.string().min(2).max(40).optional(),
});

const leaveSchema = z.object({
  userName: z.string().min(2).max(40).optional(),
});

const settingsSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  theme: z.enum(["chill", "hype", "study"]).optional(),
}).refine((value) => typeof value.name !== "undefined" || typeof value.theme !== "undefined", {
  message: "At least one setting is required",
});

function getActorName(req) {
  return req.user?.displayName || "listener";
}

router.post("/", async (req, res) => {
  const parsed = createRoomSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  let hostSpotifySession = null;
  try {
    hostSpotifySession = await ensureFreshSpotifySessionForUser(req.user?.sub, {
      minValidityMs: 90_000,
    });
  } catch {
    hostSpotifySession = null;
  }

  const room = createRoom({
    ...parsed.data,
    hostUser: getActorName(req),
    hostUserId: req.user?.sub,
    hostSpotifyAccessToken:
      hostSpotifySession?.ok && hostSpotifySession?.accessToken
        ? hostSpotifySession.accessToken
        : req.user?.spotifyAccessToken,
    hostSpotifyRefreshToken:
      hostSpotifySession?.ok && hostSpotifySession?.refreshToken
        ? hostSpotifySession.refreshToken
        : req.user?.spotifyRefreshToken,
    hostSpotifyTokenExpiresAt:
      hostSpotifySession?.ok && hostSpotifySession?.expiresAt
        ? hostSpotifySession.expiresAt
        : req.user?.spotifyTokenExpiresAt,
  });
  const publicRoom = toPublicRoom(room);
  const io = req.app.locals.io;

  if (io) {
    io.to(room.id).emit(SOCKET_EVENTS.ROOM_STATE, {
      room: publicRoom,
      reason: "room-created",
    });
  }

  return res.status(201).json({ ok: true, room: publicRoom });
});

router.post("/join", (req, res) => {
  const parsed = joinSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const requestedName = String(parsed.data.userName || "").trim();
  const actorName = requestedName || getActorName(req);

  const room = joinRoom({
    ...parsed.data,
    userName: actorName,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const publicRoom = toPublicRoom(room);
  const io = req.app.locals.io;

  if (io) {
    io.to(room.id).emit(SOCKET_EVENTS.ROOM_STATE, {
      room: publicRoom,
      reason: "room-joined",
    });
  }

  return res.status(200).json({ ok: true, room: publicRoom });
});

router.get("/:roomId", (req, res) => {
  const room = getRoomById(req.params.roomId);

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  return res.status(200).json({ ok: true, room: toPublicRoom(room) });
});

router.post("/:roomId/leave", (req, res) => {
  const parsed = leaveSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = leaveRoom({
    roomId: req.params.roomId,
    ...parsed.data,
    userName: getActorName(req),
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const publicRoom = toPublicRoom(room);
  const io = req.app.locals.io;

  if (io) {
    io.to(room.id).emit(SOCKET_EVENTS.ROOM_STATE, {
      room: publicRoom,
      reason: "room-left",
    });
  }

  return res.status(200).json({ ok: true, room: publicRoom });
});

router.patch("/:roomId/settings", (req, res) => {
  const parsed = settingsSchema.safeParse(req.body || {});

  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const { room, error } = updateRoomSettings({
    roomId: req.params.roomId,
    actorUserId: req.user?.sub,
    ...parsed.data,
  });

  if (error === "Room not found") {
    return res.status(404).json({ ok: false, message: error });
  }

  if (error) {
    return res.status(403).json({ ok: false, message: error });
  }

  const publicRoom = toPublicRoom(room);
  const io = req.app.locals.io;

  if (io) {
    io.to(room.id).emit(SOCKET_EVENTS.ROOM_STATE, {
      room: publicRoom,
      reason: "room-settings-updated",
    });
  }

  return res.status(200).json({ ok: true, room: publicRoom });
});

export default router;
