import { MOODS, SOCKET_EVENTS } from "@moodroom/shared";
import express from "express";
import { z } from "zod";
import { submitMood, toPublicRoom } from "../data/store.js";

const router = express.Router();

const keywordMap = {
  happy: ["happy", "great", "excited", "amazing", "fun", "celebrate", "sunny"],
  chill: ["chill", "calm", "relaxed", "peace", "lofi", "quiet", "slow"],
  sad: ["sad", "down", "tired", "cooked", "upset", "heartbroken", "alone"],
  hype: ["hype", "pumped", "energetic", "party", "fire", "lit", "workout"],
  focused: ["focus", "study", "work", "locked in", "productive", "deep work"],
  romantic: ["romantic", "love", "date", "crush", "heart", "candlelight"],
  nostalgic: ["nostalgic", "throwback", "old days", "memories", "retro", "classic"],
  angry: ["angry", "rage", "furious", "mad", "frustrated", "intense"],
};

const phraseRules = [
  { mood: "focused", regex: /\b(studying|exam|deadline|coding|deep work|sprint|productive)\b/g, weight: 2.3 },
  { mood: "hype", regex: /\b(workout|gym|party|lets go|go hard|pump|beast mode)\b/g, weight: 2.2 },
  { mood: "sad", regex: /\b(breakup|heartbreak|crying|miss you|alone tonight)\b/g, weight: 2.4 },
  { mood: "romantic", regex: /\b(date night|in love|falling for|crush|romance|valentine)\b/g, weight: 2.4 },
  { mood: "nostalgic", regex: /\b(childhood|school days|old memories|throwback|old songs|back then)\b/g, weight: 2.2 },
  { mood: "angry", regex: /\b(frustrated|pissed|furious|rage|mad at|annoyed)\b/g, weight: 2.5 },
  { mood: "chill", regex: /\b(winding down|night drive|just relax|calm down|slow vibe)\b/g, weight: 2.1 },
  { mood: "happy", regex: /\b(feeling great|so happy|good mood|celebrating|on top of the world)\b/g, weight: 2.1 },
];

const positiveWords = [
  "happy", "great", "amazing", "peace", "calm", "love", "celebrate", "fun", "excited", "good",
];

const negativeWords = [
  "sad", "upset", "angry", "furious", "frustrated", "cry", "heartbroken", "alone", "bad", "stressed",
];

const moodAliases = {
  calm: "chill",
  relaxed: "chill",
  energetic: "hype",
  excited: "hype",
  study: "focused",
  focus: "focused",
  romance: "romantic",
  love: "romantic",
  throwback: "nostalgic",
  retro: "nostalgic",
  rage: "angry",
  mad: "angry",
};

const moodSchema = z.object({
  userName: z.string().min(2).max(40).optional(),
  mood: z.string().min(2).max(40).optional(),
  text: z.string().min(2).max(300).optional(),
});

const classifyMoodSchema = z.object({
  mood: z.string().min(2).max(40).optional(),
  text: z.string().min(2).max(300).optional(),
});

function normalizeMoodCandidate(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) {
    return "";
  }

  const mapped = moodAliases[raw] || raw;
  if (MOODS.includes(mapped)) {
    return mapped;
  }

  return "";
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s\u0900-\u097f\u0c80-\u0cff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, Number(value) || 0));
}

function countMatches(text, regex) {
  const matches = text.match(regex);
  return Array.isArray(matches) ? matches.length : 0;
}

function detectMoodFromText(text) {
  const normalized = normalizeText(text);
  const scores = Object.fromEntries(MOODS.map((mood) => [mood, 0.1]));

  MOODS.forEach((mood) => {
    const terms = keywordMap[mood] || [];
    let score = scores[mood];

    for (const keyword of terms) {
      const safeKeyword = normalizeText(keyword);
      if (!safeKeyword) {
        continue;
      }

      const boundaryRegex = new RegExp(`\\b${safeKeyword.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}\\b`, "g");
      const hits = countMatches(normalized, boundaryRegex);
      if (hits > 0) {
        score += Math.min(2.8, hits * 1.15);
      }
    }

    scores[mood] = score;
  });

  for (const rule of phraseRules) {
    const hits = countMatches(normalized, rule.regex);
    if (hits > 0) {
      scores[rule.mood] += hits * rule.weight;
    }
  }

  const positiveCount = positiveWords.reduce(
    (sum, word) => sum + (normalized.includes(word) ? 1 : 0),
    0,
  );
  const negativeCount = negativeWords.reduce(
    (sum, word) => sum + (normalized.includes(word) ? 1 : 0),
    0,
  );
  const sentimentDelta = positiveCount - negativeCount;

  if (sentimentDelta >= 2) {
    scores.happy += 1.2;
    scores.hype += 0.8;
  }

  if (sentimentDelta <= -2) {
    scores.sad += 1.2;
    scores.angry += 0.8;
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topMood, topScore] = ranked[0] || ["chill", 0.1];
  const secondScore = ranked[1]?.[1] || 0;

  const spread = topScore - secondScore;
  const baseConfidence = 0.52 + spread * 0.12 + Math.min(0.22, topScore * 0.03);
  const confidence = clampNumber(baseConfidence, 0.45, 0.96);

  return {
    mood: topMood,
    confidence,
    source: topScore <= 0.2 ? "fallback" : "deterministic",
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
                    "Consider slang, Hinglish, and mixed-language romanized input.",
                    "If text is exam/work/deadline oriented, prefer focused.",
                    "If text implies breakup/cry/heartache, prefer sad.",
                    "If text implies rage/frustration/intensity, prefer angry.",
                    "Output schema: {\"mood\": string, \"confidence\": number}",
                    "Do not include extra keys.",
                    "Do not include markdown fences.",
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
    const normalizedMood = normalizeMoodCandidate(parsed?.mood);
    if (!parsed || !normalizedMood) {
      return null;
    }

    return {
      mood: normalizedMood,
      confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0.5)),
      source: "gemini",
    };
  } catch {
    return null;
  }
}

async function resolveDetectedMood({ mood, text }) {
  const normalizedManualMood = normalizeMoodCandidate(mood);
  if (normalizedManualMood) {
    return { mood: normalizedManualMood, confidence: 1, source: "manual" };
  }

  const deterministic = detectMoodFromText(text);
  const aiDetected = await detectMoodWithGemini(text);

  if (!aiDetected) {
    return deterministic;
  }

  if (aiDetected.mood === deterministic.mood) {
    return {
      mood: aiDetected.mood,
      confidence: clampNumber(Math.max(aiDetected.confidence, deterministic.confidence), 0.45, 0.99),
      source: "gemini-confirmed",
    };
  }

  if (aiDetected.confidence < 0.45) {
    return {
      ...deterministic,
      source: "deterministic-gemini-low-confidence",
    };
  }

  if (deterministic.confidence >= 0.78 && aiDetected.confidence <= 0.62) {
    return {
      ...deterministic,
      source: "deterministic-overrule",
    };
  }

  if (aiDetected.confidence - deterministic.confidence >= 0.15) {
    return aiDetected;
  }

  return deterministic.confidence >= aiDetected.confidence ? deterministic : aiDetected;
}

router.post("/mood/classify", async (req, res) => {
  const parsed = classifyMoodSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const { mood, text } = parsed.data;
  if (!mood && !text) {
    return res.status(400).json({
      ok: false,
      message: "Either mood or text is required",
    });
  }

  if (mood && !normalizeMoodCandidate(mood)) {
    return res.status(400).json({
      ok: false,
      message: `Unsupported mood. Allowed moods: ${MOODS.join(", ")}`,
    });
  }

  const detected = await resolveDetectedMood({
    mood,
    text: text || "",
  });

  return res.status(200).json({
    ok: true,
    mood: detected,
  });
});

router.post("/:roomId/mood", async (req, res) => {
  const parsed = moodSchema.safeParse(req.body || {});

  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const { mood, text } = parsed.data;
  const userName = req.user?.displayName || "listener";

  if (!mood && !text) {
    return res.status(400).json({
      ok: false,
      message: "Either mood or text is required",
    });
  }

  if (mood && !normalizeMoodCandidate(mood)) {
    return res.status(400).json({
      ok: false,
      message: `Unsupported mood. Allowed moods: ${MOODS.join(", ")}`,
    });
  }

  const detected = await resolveDetectedMood({ mood, text: text || "" });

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
