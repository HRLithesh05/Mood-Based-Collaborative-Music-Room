import { MOODS, SOCKET_EVENTS } from "@moodroom/shared";
import express from "express";
import { z } from "zod";
import { submitMood, toPublicRoom } from "../data/store.js";

const router = express.Router();

const keywordMap = {
  happy: ["happy", "great", "excited", "amazing", "fun"],
  chill: ["chill", "calm", "relaxed", "peace", "lofi"],
  sad: ["sad", "down", "tired", "cooked", "upset"],
  hype: ["hype", "pumped", "energetic", "party", "fire"],
  focused: ["focus", "study", "work", "locked in", "productive"],
};

const moodSchema = z.object({
  userName: z.string().min(2).max(40).optional(),
  mood: z.enum(MOODS).optional(),
  text: z.string().min(2).max(300).optional(),
});

function detectMoodFromText(text) {
  const normalized = (text || "").toLowerCase();

  let detected = "chill";
  let score = 0;

  MOODS.forEach((mood) => {
    const currentScore = keywordMap[mood].reduce((sum, keyword) => {
      return sum + (normalized.includes(keyword) ? 1 : 0);
    }, 0);

    if (currentScore > score) {
      score = currentScore;
      detected = mood;
    }
  });

  return {
    mood: detected,
    confidence: score === 0 ? 0.5 : Math.min(0.6 + score * 0.1, 0.95),
    source: score === 0 ? "fallback" : "deterministic",
  };
}

function parseJsonObjectFromText(value) {
  if (!value || typeof value !== "string") {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    const start = value.indexOf("{");
    const end = value.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(value.slice(start, end + 1));
      } catch {
        return null;
      }
    }

    return null;
  }
}

async function detectMoodWithGemini(text) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return null;
  }

  try {
    const moodList = MOODS.join(", ");
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: [
                    "Return JSON only.",
                    "Classify text into one mood.",
                    `Allowed moods: ${moodList}`,
                    `Text: ${text}`,
                    "Output schema: {\"mood\": string, \"confidence\": number}",
                  ].join("\n"),
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
          },
        }),
      },
    );

    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    const textValue = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!textValue) {
      return null;
    }

    const parsed = parseJsonObjectFromText(textValue);
    if (!parsed || !MOODS.includes(parsed.mood)) {
      return null;
    }

    return {
      mood: parsed.mood,
      confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0.5)),
      source: "gemini",
    };
  } catch {
    return null;
  }
}

router.post("/:roomId/mood", async (req, res) => {
  const parsed = moodSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const { mood, text } = parsed.data;
  const userName = req.user?.displayName || "guest";

  if (!mood && !text) {
    return res.status(400).json({
      ok: false,
      message: "Either mood or text is required",
    });
  }

  let detected;

  if (mood) {
    detected = { mood, confidence: 1, source: "manual" };
  } else {
    const aiDetected = await detectMoodWithGemini(text);
    detected = aiDetected || detectMoodFromText(text);
  }

  const room = submitMood({
    roomId: req.params.roomId,
    userName,
    mood: detected.mood,
    text: text || "",
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const publicRoom = toPublicRoom(room);

  const io = req.app.locals.io;

  if (io) {
    io.to(room.id).emit(SOCKET_EVENTS.ROOM_STATE, {
      room: publicRoom,
      reason: "mood-updated",
    });
  }

  return res.status(200).json({
    ok: true,
    mood: detected,
    room: publicRoom,
  });
});

export default router;
