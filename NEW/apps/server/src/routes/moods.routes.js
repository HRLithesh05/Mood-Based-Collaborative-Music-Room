import express from "express";
import { z } from "zod";
import { MOODS, SOCKET_EVENTS } from "@new/shared";
import { submitMood, toPublicRoom } from "../store.js";

const router = express.Router();

const moodSchema = z.object({
  mood: z.enum(MOODS).optional(),
  text: z.string().min(2).max(300).optional(),
});

const keywords = {
  happy: ["happy", "great", "excited", "fun", "awesome"],
  chill: ["chill", "calm", "relax", "lofi", "quiet"],
  sad: ["sad", "down", "upset", "lonely", "tired"],
  hype: ["hype", "party", "energy", "pump", "fire"],
  focused: ["focus", "study", "work", "locked", "productive"],
};

function detectMoodFromText(text) {
  const value = String(text || "").toLowerCase();
  let winner = "chill";
  let score = 0;

  for (const mood of MOODS) {
    const current = keywords[mood].reduce(
      (sum, word) => sum + (value.includes(word) ? 1 : 0),
      0,
    );
    if (current > score) {
      score = current;
      winner = mood;
    }
  }

  return {
    mood: winner,
    confidence: score === 0 ? 0.5 : Math.min(0.95, 0.6 + score * 0.1),
    source: score === 0 ? "fallback" : "keyword",
  };
}

router.post("/:roomId/mood", (req, res) => {
  const parsed = moodSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  if (!parsed.data.mood && !parsed.data.text) {
    return res.status(400).json({ ok: false, message: "Either mood or text is required" });
  }

  const detected = parsed.data.mood
    ? { mood: parsed.data.mood, confidence: 1, source: "manual" }
    : detectMoodFromText(parsed.data.text);

  const room = submitMood({
    roomId: req.params.roomId,
    userName: req.user.displayName,
    mood: detected.mood,
    text: parsed.data.text || "",
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const io = req.app.locals.io;
  if (io) {
    io.to(room.id).emit(SOCKET_EVENTS.ROOM_STATE, {
      room: toPublicRoom(room),
      reason: "mood-updated",
    });
  }

  return res.status(200).json({ ok: true, mood: detected, room: toPublicRoom(room) });
});

export default router;
