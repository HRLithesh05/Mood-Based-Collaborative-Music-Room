import express from "express";
import { z } from "zod";
import { SOCKET_EVENTS } from "@new/shared";
import { createRoom, getRoomById, joinRoom, leaveRoom, toPublicRoom } from "../store.js";

const router = express.Router();

const createSchema = z.object({
  name: z.string().min(2).max(80),
  theme: z.enum(["chill", "hype", "study"]),
});

const joinSchema = z.object({
  code: z.string().length(6),
});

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

router.post("/", (req, res) => {
  const parsed = createSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = createRoom({
    name: parsed.data.name,
    theme: parsed.data.theme,
    hostUser: req.user.displayName,
    hostUserId: req.user.sub,
  });

  emitRoomState(req, room, "room-created");
  return res.status(201).json({ ok: true, room: toPublicRoom(room) });
});

router.post("/join", (req, res) => {
  const parsed = joinSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = joinRoom({
    code: parsed.data.code.toUpperCase(),
    userName: req.user.displayName,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  emitRoomState(req, room, "room-joined");
  return res.status(200).json({ ok: true, room: toPublicRoom(room) });
});

router.get("/:roomId", (req, res) => {
  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  return res.status(200).json({ ok: true, room: toPublicRoom(room) });
});

router.post("/:roomId/leave", (req, res) => {
  const room = leaveRoom({
    roomId: req.params.roomId,
    userName: req.user.displayName,
  });

  if (!room) {
    return res.status(200).json({ ok: true, room: null });
  }

  emitRoomState(req, room, "room-left");
  return res.status(200).json({ ok: true, room: toPublicRoom(room) });
});

export default router;
