import express from "express";
import { z } from "zod";
import { SOCKET_EVENTS } from "@moodroom/shared";
import {
  advanceToNextTrack,
  addTrackToQueue,
  getRoomById,
  setHostPlaybackDevice,
  setPlaybackState,
  syncRoomHostSpotifySession,
  toPublicRoom,
  voteTrack,
} from "../data/store.js";
import { ensureFreshSpotifySessionForUser } from "../utils/spotify.js";

const router = express.Router();
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

const moodToGenres = {
  happy: ["pop", "dance", "happy"],
  chill: ["ambient", "sleep", "study"],
  sad: ["acoustic", "sad", "piano"],
  hype: ["edm", "hip-hop", "party"],
  focused: ["study", "piano", "jazz"],
};

const fallbackTracksByMood = {
  happy: {
    id: "0VjIjW4GlUZAMYd2vXMi3b",
    name: "Blinding Lights",
    artist: "The Weeknd",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:0VjIjW4GlUZAMYd2vXMi3b",
    spotifyUrl: "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b",
  },
  chill: {
    id: "2takcwOaAZWiXQijPHIx7B",
    name: "Sunset Lover",
    artist: "Petit Biscuit",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:2takcwOaAZWiXQijPHIx7B",
    spotifyUrl: "https://open.spotify.com/track/2takcwOaAZWiXQijPHIx7B",
  },
  sad: {
    id: "4uLU6hMCjMI75M1A2tKUQC",
    name: "Never Gonna Give You Up",
    artist: "Rick Astley",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:4uLU6hMCjMI75M1A2tKUQC",
    spotifyUrl: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
  },
  hype: {
    id: "2xLMifQCjDGFmkHkpNLD9h",
    name: "SICKO MODE",
    artist: "Travis Scott",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:2xLMifQCjDGFmkHkpNLD9h",
    spotifyUrl: "https://open.spotify.com/track/2xLMifQCjDGFmkHkpNLD9h",
  },
  focused: {
    id: "7qiZfU4dY1lWllzX7mPBI3",
    name: "Shape of You",
    artist: "Ed Sheeran",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:7qiZfU4dY1lWllzX7mPBI3",
    spotifyUrl: "https://open.spotify.com/track/7qiZfU4dY1lWllzX7mPBI3",
  },
};

const MOOD_SIGNAL_TERMS = {
  happy: ["happy", "upbeat", "feel good", "party", "dance", "sunny", "joy"],
  chill: ["chill", "lofi", "calm", "ambient", "night", "soft", "relax"],
  sad: ["sad", "acoustic", "melancholy", "heart", "rain", "slow", "piano"],
  hype: ["hype", "edm", "club", "bass", "trap", "festival", "energy"],
  focused: ["focus", "study", "instrumental", "minimal", "work", "concentration", "jazz"],
};

const hostDeviceSchema = z.object({
  deviceId: z.string().min(5),
});

const playSchema = z.object({
  trackId: z.string().optional(),
  deviceId: z.string().min(5).optional(),
});

const volumeSchema = z.object({
  volume: z.number().min(0).max(100),
});

const voteSchema = z.object({
  trackId: z.string().min(1),
  vote: z.enum(["dope", "drop"]),
});

const queueSearchSchema = z.object({
  query: z.string().min(2).max(120),
});

const queueLinkSchema = z.object({
  spotifyUrl: z.string().min(8).max(400),
});

const queueAddSchema = z.object({
  strategy: z.enum(["mood", "auto"]).optional(),
  count: z.number().int().min(1).max(10).optional(),
});

const QUEUE_RECENT_WINDOW_DEPTH = 420;

function buildSafeSpotifyDebug({ route, stage, reason, status, source, tracker } = {}) {
  const debug = {
    route: String(route || "").trim(),
    stage: String(stage || "").trim(),
    reason: String(reason || "unknown").trim(),
    status: Number(status) || 0,
  };

  const normalizedSource = String(source || "").trim();
  if (normalizedSource) {
    debug.source = normalizedSource;
  }

  if (tracker?.failureCount) {
    debug.spotifyFailures = {
      count: tracker.failureCount,
      statuses: tracker.statuses,
      reasons: tracker.reasons,
    };
  }

  return debug;
}

function logSpotifyRouteWarning({
  route,
  roomId,
  actorUserId,
  stage,
  reason,
  status,
  source,
  tracker,
} = {}) {
  console.warn("[spotify-route-warning]", {
    route: String(route || "").trim(),
    roomId: String(roomId || "").trim(),
    hasActorUserId: Boolean(actorUserId),
    stage: String(stage || "").trim(),
    reason: String(reason || "unknown").trim(),
    status: Number(status) || 0,
    source: String(source || "").trim(),
    spotifyFailures: tracker?.failureCount ? tracker : undefined,
  });
}

function createSpotifyFailureTracker() {
  return {
    failureCount: 0,
    statuses: {},
    reasons: [],
  };
}

function trackSpotifyFailure(tracker, { status, reason } = {}) {
  if (!tracker) {
    return;
  }

  tracker.failureCount += 1;
  const key = String(Number(status) || 0);
  tracker.statuses[key] = (tracker.statuses[key] || 0) + 1;

  const normalizedReason = String(reason || "").trim();
  if (
    normalizedReason &&
    !tracker.reasons.includes(normalizedReason) &&
    tracker.reasons.length < 5
  ) {
    tracker.reasons.push(normalizedReason);
  }
}

function pickGenres(room) {
  const mood = room?.vibe?.dominantMood || room?.theme || "chill";
  return moodToGenres[mood] || moodToGenres.chill;
}

function getBaseMoodQueries(room) {
  const mood = room?.vibe?.dominantMood || room?.theme || "chill";
  const genres = pickGenres(room);
  return [
    [mood, ...genres, "songs"].join(" "),
    `${mood} ${genres[0] || "playlist"} multilingual`,
    `${mood} hindi tamil telugu songs`,
    `${mood} kpop latin arabic songs`,
    `${mood} global playlist`,
  ];
}

function getEmergencyQueries(room) {
  const mood = room?.vibe?.dominantMood || room?.theme || "chill";
  return [
    `${mood} hits`,
    "top global songs any language",
    "viral songs multilingual",
    "best songs 2026 hindi tamil telugu",
    "kpop latin arabic hits",
  ];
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

function buildVotePreferenceSummary(room) {
  const queue = Array.isArray(room?.queue) ? room.queue : [];
  const loved = queue
    .filter((track) => Number(track.voteScore) > 0)
    .sort((a, b) => Number(b.voteScore) - Number(a.voteScore))
    .slice(0, 4)
    .map((track) => `${track.name} - ${track.artist}`);
  const dropped = queue
    .filter((track) => Number(track.voteScore) < 0)
    .sort((a, b) => Number(a.voteScore) - Number(b.voteScore))
    .slice(0, 4)
    .map((track) => `${track.name} - ${track.artist}`);

  return {
    loved,
    dropped,
  };
}

async function buildGeminiQueueQueries(room) {
  const fallbackQueries = getBaseMoodQueries(room);
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return {
      queries: fallbackQueries,
      source: "fallback",
    };
  }

  try {
    const mood = room?.vibe?.dominantMood || room?.theme || "chill";
    const energy = Number(room?.vibe?.energy) || 50;
    const votePrefs = buildVotePreferenceSummary(room);
    const response = await fetch(
      `${GEMINI_API_BASE}/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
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
                    "Build Spotify search queries for queue recommendations.",
                    `Mood: ${mood}`,
                    `Energy: ${energy}`,
                    `Loved tracks: ${votePrefs.loved.join(" | ") || "none"}`,
                    `Dropped tracks: ${votePrefs.dropped.join(" | ") || "none"}`,
                    "Need multilingual songs and mixed language queries.",
                    "Output schema: {\"queries\": string[3..6]}",
                    "Do not include markdown fences.",
                  ].join("\n"),
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: "application/json",
          },
        }),
      },
    );

    if (!response.ok) {
      return {
        queries: fallbackQueries,
        source: "fallback",
      };
    }

    const payload = await response.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = parseJsonObjectFromText(text);
    const queries = Array.isArray(parsed?.queries)
      ? parsed.queries
          .map((value) => String(value || "").trim())
          .filter((value) => value.length >= 3)
          .slice(0, 6)
      : [];

    return {
      queries: queries.length ? Array.from(new Set([...queries, ...fallbackQueries])) : fallbackQueries,
      source: queries.length ? "gemini" : "fallback",
    };
  } catch {
    return {
      queries: fallbackQueries,
      source: "fallback",
    };
  }
}

function mapTrack(track) {
  const trackId = String(track?.id || "").trim();
  const uri = String(track?.uri || "").trim();
  return {
    id: trackId,
    name: String(track?.name || "").trim(),
    artist: track.artists?.map((artist) => artist.name).join(", ") || "Unknown",
    durationMs: Number(track.duration_ms) || 0,
    albumImage: track.album?.images?.[0]?.url || "",
    uri,
    previewUrl: track.preview_url || "",
    spotifyUrl: track.external_urls?.spotify || "",
  };
}

function isPlayableTrack(track) {
  const id = String(track?.id || "").trim();
  const uri = String(track?.uri || "").trim();
  return Boolean(id && uri.startsWith("spotify:track:"));
}

function dedupeTracksById(rows = []) {
  const list = Array.isArray(rows) ? rows : [];
  const seen = new Set();
  return list.filter((track) => {
    const id = String(track?.id || "").trim();
    if (!id || seen.has(id)) {
      return false;
    }
    seen.add(id);
    return true;
  });
}

function buildQueueExclusionIds(
  room,
  {
    includeCurrentTrack = true,
    includeHistory = true,
    historyDepth = QUEUE_RECENT_WINDOW_DEPTH,
  } = {},
) {
  const currentTrackIds = includeCurrentTrack
    ? [
      room?.playback?.currentTrackId,
      room?.queue?.[0]?.id,
    ].filter(Boolean)
    : [];
  const queueIds = (room?.queue || []).map((track) => track?.id).filter(Boolean);
  const historyIds = includeHistory
    ? (room?.trackHistoryIds || []).filter(Boolean).slice(-historyDepth)
    : [];

  return new Set([...currentTrackIds, ...queueIds, ...historyIds]);
}

function extractSpotifyTrackId(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return "";
  }

  if (raw.startsWith("spotify:track:")) {
    return raw.split(":").pop() || "";
  }

  const directMatch = raw.match(/^[A-Za-z0-9]{22}$/);
  if (directMatch) {
    return directMatch[0];
  }

  try {
    const parsed = new URL(raw);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const trackIndex = segments.findIndex((segment) => segment === "track");
    if (trackIndex >= 0 && segments[trackIndex + 1]) {
      return segments[trackIndex + 1].split("?")[0];
    }
  } catch {
    return "";
  }

  return "";
}

async function fetchSpotifyTrackById({
  accessToken,
  trackId,
  includeMeta = false,
  failureTracker = null,
}) {
  if (!trackId) {
    if (includeMeta) {
      return {
        track: null,
        status: 0,
        reason: "track-id-missing",
      };
    }
    return null;
  }

  try {
    const response = await fetch(`https://api.spotify.com/v1/tracks/${encodeURIComponent(trackId)}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const reason = response.status === 401
        ? "spotify-auth-expired"
        : "spotify-track-fetch-failed";
      trackSpotifyFailure(failureTracker, {
        status: response.status,
        reason,
      });

      if (includeMeta) {
        return {
          track: null,
          status: response.status,
          reason,
        };
      }

      return null;
    }

    const payload = await response.json();
    const mappedTrack = payload?.id ? mapTrack(payload) : null;
    if (includeMeta) {
      return {
        track: mappedTrack,
        status: mappedTrack ? 200 : 404,
        reason: mappedTrack ? "ok" : "spotify-track-missing",
      };
    }

    return mappedTrack;
  } catch {
    trackSpotifyFailure(failureTracker, {
      status: 0,
      reason: "spotify-track-fetch-network-failed",
    });

    if (includeMeta) {
      return {
        track: null,
        status: 0,
        reason: "spotify-track-fetch-network-failed",
      };
    }

    return null;
  }
}

async function searchFirstSpotifyTrack({
  accessToken,
  query,
  excludeIds = new Set(),
  includeMeta = false,
  failureTracker = null,
}) {
  const params = new URLSearchParams({
    q: String(query || "").trim(),
    type: "track",
    limit: "10",
  });

  try {
    const response = await fetch(`https://api.spotify.com/v1/search?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const reason = response.status === 401
        ? "spotify-auth-expired"
        : "spotify-search-failed";
      trackSpotifyFailure(failureTracker, {
        status: response.status,
        reason,
      });

      if (includeMeta) {
        return {
          track: null,
          status: response.status,
          reason,
        };
      }

      return null;
    }

    const payload = await response.json();
    const items = payload?.tracks?.items || [];
    const firstAvailable = items
      .map(mapTrack)
      .find((track) => track?.id && !excludeIds.has(track.id));

    if (includeMeta) {
      return {
        track: firstAvailable || null,
        status: firstAvailable ? 200 : 404,
        reason: firstAvailable ? "ok" : "spotify-search-empty",
      };
    }

    return firstAvailable || null;
  } catch {
    trackSpotifyFailure(failureTracker, {
      status: 0,
      reason: "spotify-search-network-failed",
    });

    if (includeMeta) {
      return {
        track: null,
        status: 0,
        reason: "spotify-search-network-failed",
      };
    }

    return null;
  }
}

async function searchMoodTracks({
  accessToken,
  queries,
  excludeIds = new Set(),
  failureTracker = null,
}) {
  const discovered = [];
  const seen = new Set();
  const normalizedQueries = Array.isArray(queries) && queries.length
    ? Array.from(new Set(queries.map((value) => String(value || "").trim()).filter(Boolean)))
    : ["chill playlist"];

  for (const query of normalizedQueries.slice(0, 12)) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const offset = Math.floor(Math.random() * 900);
      const params = new URLSearchParams({
        q: query,
        type: "track",
        limit: "50",
        offset: String(offset),
        market: "from_token",
      });

      let items = [];
      try {
        const response = await fetch(`https://api.spotify.com/v1/search?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (!response.ok) {
          const reason = response.status === 401
            ? "spotify-auth-expired"
            : "spotify-search-failed";
          trackSpotifyFailure(failureTracker, {
            status: response.status,
            reason,
          });
          continue;
        }

        const payload = await response.json();
        items = payload?.tracks?.items || [];
      } catch {
        trackSpotifyFailure(failureTracker, {
          status: 0,
          reason: "spotify-search-network-failed",
        });
        continue;
      }

      for (const item of items) {
        const mapped = mapTrack(item);
        if (!mapped.id || excludeIds.has(mapped.id) || seen.has(mapped.id)) {
          continue;
        }

        seen.add(mapped.id);
        discovered.push(mapped);
      }

      if (discovered.length >= 120) {
        return discovered;
      }
    }
  }

  return discovered;
}

async function fetchRecommendationTracks({
  accessToken,
  room,
  excludeIds = new Set(),
  failureTracker = null,
}) {
  const genres = pickGenres(room).slice(0, 5);
  if (!genres.length) {
    return [];
  }

  const seedGroups = [
    genres.slice(0, 5),
    genres.slice(0, 3),
    [genres[0], "pop", "world-music"].filter(Boolean),
    [genres[0], "latin", "k-pop"].filter(Boolean),
  ];

  const collected = [];
  const attempted = new Set();

  for (const group of seedGroups) {
    const seedGenres = Array.from(new Set(group)).slice(0, 5).join(",");
    if (!seedGenres || attempted.has(seedGenres)) {
      continue;
    }
    attempted.add(seedGenres);

    const params = new URLSearchParams({
      seed_genres: seedGenres,
      limit: "40",
      market: "from_token",
    });

    let items = [];
    try {
      const response = await fetch(`https://api.spotify.com/v1/recommendations?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        const reason = response.status === 401
          ? "spotify-auth-expired"
          : "spotify-recommendations-failed";
        trackSpotifyFailure(failureTracker, {
          status: response.status,
          reason,
        });
        continue;
      }

      const payload = await response.json();
      items = payload?.tracks || [];
    } catch {
      trackSpotifyFailure(failureTracker, {
        status: 0,
        reason: "spotify-recommendations-network-failed",
      });
      continue;
    }

    collected.push(
      ...items
        .map(mapTrack)
        .filter((track) => track?.id && !excludeIds.has(track.id)),
    );

    if (collected.length >= 100) {
      break;
    }
  }

  return dedupeTracksById(collected);
}

function normalizeTrackText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s\-\u0600-\u06ff\u0900-\u097f\u0b80-\u0bff\u0c00-\u0c7f\uac00-\ud7af]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectTrackLanguageBucket(track) {
  const text = `${String(track?.name || "")} ${String(track?.artist || "")}`;
  if (/[\u0b80-\u0bff]/.test(text)) {
    return "tamil";
  }
  if (/[\u0c00-\u0c7f]/.test(text)) {
    return "telugu";
  }
  if (/[\u0900-\u097f]/.test(text)) {
    return "hindi";
  }
  if (/[\uac00-\ud7af]/.test(text)) {
    return "korean";
  }
  if (/[\u0600-\u06ff]/.test(text)) {
    return "arabic";
  }
  if (/[a-z]/i.test(text)) {
    return "english";
  }

  return "global";
}

function buildQueueVoteAffinity(room) {
  const prefs = buildVotePreferenceSummary(room);
  const lovedArtists = new Set(
    prefs.loved
      .map((entry) => String(entry).split(" - ")[1] || "")
      .map((value) => normalizeTrackText(value))
      .filter(Boolean),
  );
  const droppedArtists = new Set(
    prefs.dropped
      .map((entry) => String(entry).split(" - ")[1] || "")
      .map((value) => normalizeTrackText(value))
      .filter(Boolean),
  );

  return {
    lovedArtists,
    droppedArtists,
  };
}

function scoreMoodFit(track, mood, genres = []) {
  const normalizedText = normalizeTrackText(`${track?.name || ""} ${track?.artist || ""}`);
  if (!normalizedText) {
    return 0;
  }

  const moodTerms = MOOD_SIGNAL_TERMS[mood] || MOOD_SIGNAL_TERMS.chill;
  const genreTerms = Array.isArray(genres) ? genres : [];
  const terms = Array.from(new Set([...moodTerms, ...genreTerms]))
    .map((value) => normalizeTrackText(value))
    .filter(Boolean);

  let score = 0;
  for (const term of terms) {
    if (normalizedText.includes(term)) {
      score += 1.1;
    }
  }

  return score;
}

function rankQueueCandidates(candidates, room, {
  strategy = "auto",
  selectedLanguageCounts = {},
} = {}) {
  const rows = Array.isArray(candidates) ? candidates : [];
  if (!rows.length) {
    return [];
  }

  const mood = room?.vibe?.dominantMood || room?.theme || "chill";
  const genres = pickGenres(room);
  const voteAffinity = buildQueueVoteAffinity(room);

  return rows
    .map((track) => {
      const artistText = normalizeTrackText(track?.artist || "");
      const languageBucket = detectTrackLanguageBucket(track);
      const languageCount = Number(selectedLanguageCounts?.[languageBucket] || 0);

      let score = 1;
      score += scoreMoodFit(track, mood, genres);

      if (track?.previewUrl) {
        score += 0.6;
      }

      if (strategy !== "mood") {
        if (voteAffinity.lovedArtists.size && voteAffinity.lovedArtists.has(artistText)) {
          score += 3;
        }

        if (voteAffinity.droppedArtists.size && voteAffinity.droppedArtists.has(artistText)) {
          score -= 2;
        }
      }

      if (languageCount === 0) {
        score += 0.9;
      } else {
        score -= languageCount * 1.25;
      }

      // Small jitter avoids deterministic repetition when many tracks tie.
      score += Math.random() * 0.2;

      return {
        track,
        score,
        languageBucket,
      };
    })
    .sort((a, b) => b.score - a.score);
}

function pickFallbackTrack(room, excludeIds = new Set()) {
  const moodKey = room?.vibe?.dominantMood || "chill";
  const moodFirst = fallbackTracksByMood[moodKey] || fallbackTracksByMood.chill;
  const pool = [
    moodFirst,
    ...Object.values(fallbackTracksByMood),
  ]
    .filter((track, idx, all) => track?.id && all.findIndex((row) => row.id === track.id) === idx)
    .filter((track) => !excludeIds.has(track.id) && isPlayableTrack(track));

  if (!pool.length) {
    return null;
  }

  const selected = pool[Math.floor(Math.random() * pool.length)] || pool[0];
  return {
    ...selected,
    durationMs: 0,
  };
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

function collectPlayableQueueTracks(room, preferredTrackId = "") {
  const rows = Array.isArray(room?.queue) ? room.queue : [];
  const deduped = [];
  const seen = new Set();

  for (const track of rows) {
    if (!track?.id || !track?.uri || seen.has(track.id)) {
      continue;
    }

    seen.add(track.id);
    deduped.push(track);
  }

  if (!preferredTrackId) {
    return deduped;
  }

  const preferredIndex = deduped.findIndex((track) => track.id === preferredTrackId);
  if (preferredIndex <= 0) {
    return deduped;
  }

  const [preferred] = deduped.splice(preferredIndex, 1);
  deduped.unshift(preferred);
  return deduped;
}

function normalizePlaybackResult({ spotifyResult, playbackTarget, room, currentTrack } = {}) {
  const result = spotifyResult || { ok: false, skipped: true, reason: "unknown" };
  if (result.ok) {
    return result;
  }

  const playableQueue = collectPlayableQueueTracks(room, currentTrack?.id || "");
  const hasPlayableQueueTrack = playableQueue.length > 0;
  const availableDeviceCount = Number(playbackTarget?.availableDeviceCount) || 0;
  const playableDeviceCount = Array.isArray(playbackTarget?.playableDeviceIds)
    ? playbackTarget.playableDeviceIds.length
    : 0;
  const hasDeviceTarget = Boolean(playbackTarget?.deviceId) || playableDeviceCount > 0;

  if (!hasDeviceTarget && availableDeviceCount === 0) {
    return {
      ...result,
      reason: "no-available-device",
      detail: result.detail || "No Spotify playback device is currently available.",
    };
  }

  if (!currentTrack?.uri || (!hasPlayableQueueTrack && result.reason === "track-unplayable")) {
    return {
      ...result,
      reason: "no-playable-track",
      detail: result.detail || "No playable Spotify track is currently available.",
    };
  }

  return result;
}

async function callSpotifyPlayback({ accessToken, deviceId }, endpoint, method, body) {
  if (!accessToken) {
    return { ok: false, skipped: true, reason: "host-token-missing" };
  }

  const separator = endpoint.includes("?") ? "&" : "?";
  const deviceSuffix = deviceId
    ? `${separator}device_id=${encodeURIComponent(deviceId)}`
    : "";
  const url = `https://api.spotify.com/v1/me/player/${endpoint}${deviceSuffix}`;
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const detail = await response.text();
    const normalized = detail.toLowerCase();
    let reason = "spotify-playback-failed";
    if (response.status === 401) {
      reason = "spotify-auth-expired";
    } else if (
      normalized.includes("invalid access token") ||
      normalized.includes("token expired") ||
      normalized.includes("the access token expired")
    ) {
      reason = "spotify-auth-expired";
    } else if (normalized.includes("no active device") || response.status === 404) {
      reason = "no-active-device";
    } else if (normalized.includes("premium")) {
      reason = "premium-required";
    } else if (response.status === 429) {
      reason = "spotify-rate-limited";
    } else if (
      normalized.includes("not playable") ||
      normalized.includes("restriction violated") ||
      normalized.includes("track unavailable") ||
      normalized.includes("unavailable")
    ) {
      reason = "track-unplayable";
    }

    return {
      ok: false,
      skipped: false,
      status: response.status,
      reason,
      detail,
    };
  }

  return { ok: true };
}

async function transferSpotifyPlaybackToDevice({ accessToken, deviceId, play = false }) {
  if (!accessToken || !deviceId) {
    return { ok: false, skipped: true };
  }

  const response = await fetch("https://api.spotify.com/v1/me/player", {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      device_ids: [deviceId],
      play: Boolean(play),
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    return {
      ok: false,
      status: response.status,
      detail,
    };
  }

  return { ok: true };
}

async function fetchSpotifyDevices({ accessToken }) {
  if (!accessToken) {
    return [];
  }

  try {
    const response = await fetch("https://api.spotify.com/v1/me/player/devices", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      return [];
    }

    const payload = await response.json();
    return Array.isArray(payload?.devices) ? payload.devices : [];
  } catch {
    return [];
  }
}

function pickSpotifyPlaybackDeviceId(devices, preferredDeviceId) {
  const rows = Array.isArray(devices) ? devices : [];
  if (!rows.length) {
    return "";
  }

  const preferred = rows.find(
    (device) => device?.id === preferredDeviceId && !device?.is_restricted,
  );
  if (preferred?.id) {
    return preferred.id;
  }

  const active = rows.find((device) => device?.is_active && !device?.is_restricted);
  if (active?.id) {
    return active.id;
  }

  const firstPlayable = rows.find((device) => !device?.is_restricted);
  return firstPlayable?.id || "";
}

function listSpotifyPlayableDeviceIds(devices, preferredDeviceId) {
  const rows = Array.isArray(devices) ? devices : [];
  const ids = [];
  const seen = new Set();

  function pushId(value) {
    const id = String(value || "").trim();
    if (!id || seen.has(id)) {
      return;
    }
    seen.add(id);
    ids.push(id);
  }

  const preferred = rows.find(
    (device) => device?.id === preferredDeviceId && !device?.is_restricted,
  );
  pushId(preferred?.id);

  rows
    .filter((device) => device?.is_active && !device?.is_restricted)
    .forEach((device) => pushId(device?.id));

  rows
    .filter((device) => !device?.is_restricted)
    .forEach((device) => pushId(device?.id));

  return ids;
}

async function playSpotifyTrackOnTargets({
  accessToken,
  trackUri,
  candidateDeviceIds = [],
}) {
  if (!accessToken || !trackUri) {
    return {
      spotifyResult: { ok: false, skipped: true, reason: "missing-playback-input" },
      usedDeviceId: "",
    };
  }

  let lastResult = { ok: false, skipped: true, reason: "no-target-device" };
  const targetIds = Array.isArray(candidateDeviceIds)
    ? candidateDeviceIds.filter(Boolean)
    : [];

  for (const deviceId of targetIds) {
    const target = { accessToken, deviceId };

    await transferSpotifyPlaybackToDevice({ ...target, play: true });
    let result = await callSpotifyPlayback(target, "play", "PUT", {
      uris: [trackUri],
    });

    if (!result.ok && result.reason === "no-active-device") {
      await transferSpotifyPlaybackToDevice({ ...target, play: true });
      result = await callSpotifyPlayback(target, "play", "PUT", {
        uris: [trackUri],
      });
    }

    if (result.ok) {
      return {
        spotifyResult: result,
        usedDeviceId: deviceId,
      };
    }

    lastResult = result;
  }

  // Final fallback: ask Spotify to play on whichever device is currently active.
  const activeFallback = await callSpotifyPlayback(
    { accessToken, deviceId: "" },
    "play",
    "PUT",
    { uris: [trackUri] },
  );

  if (activeFallback.ok) {
    return {
      spotifyResult: activeFallback,
      usedDeviceId: "",
    };
  }

  return {
    spotifyResult: activeFallback && !activeFallback.ok ? activeFallback : lastResult,
    usedDeviceId: "",
  };
}

async function resolveHostPlaybackCredentials(room, actorUserId) {
  if (!room?.hostUserId) {
    if (actorUserId) {
      const actorSession = await ensureFreshSpotifySessionForUser(actorUserId, {
        minValidityMs: 90_000,
      });

      if (actorSession.ok && actorSession.accessToken) {
        return {
          accessToken: actorSession.accessToken,
          deviceId: room?.hostSpotifyDeviceId || "",
        };
      }
    }

    return {
      accessToken: room?.hostSpotifyAccessToken || "",
      deviceId: room?.hostSpotifyDeviceId || "",
    };
  }

  const hostSession = await ensureFreshSpotifySessionForUser(room.hostUserId, {
    minValidityMs: 90_000,
  });

  if (hostSession.ok && hostSession.accessToken) {
    syncRoomHostSpotifySession({
      roomId: room.id,
      accessToken: hostSession.accessToken,
      refreshToken: hostSession.refreshToken,
      tokenExpiresAt: hostSession.expiresAt,
    });

    return {
      accessToken: hostSession.accessToken,
      deviceId: room.hostSpotifyDeviceId || "",
    };
  }

  if (actorUserId) {
    const actorSession = await ensureFreshSpotifySessionForUser(actorUserId, {
      minValidityMs: 90_000,
    });

    if (actorSession.ok && actorSession.accessToken) {
      return {
        accessToken: actorSession.accessToken,
        deviceId: room.hostSpotifyDeviceId || "",
      };
    }
  }

  return {
    accessToken: room.hostSpotifyAccessToken || "",
    deviceId: room.hostSpotifyDeviceId || "",
  };
}

async function resolveHostPlaybackTarget(room, actorUserId, requestedDeviceId = "") {
  const credentials = await resolveHostPlaybackCredentials(room, actorUserId);
  if (!credentials?.accessToken) {
    return {
      accessToken: "",
      deviceId: "",
      availableDeviceCount: 0,
      hasActiveDevice: false,
    };
  }

  const devices = await fetchSpotifyDevices({ accessToken: credentials.accessToken });
  const selectedDeviceId = pickSpotifyPlaybackDeviceId(
    devices,
    String(requestedDeviceId || credentials.deviceId || ""),
  );
  const playableDeviceIds = listSpotifyPlayableDeviceIds(
    devices,
    String(requestedDeviceId || credentials.deviceId || selectedDeviceId),
  );

  return {
    accessToken: credentials.accessToken,
    deviceId: selectedDeviceId,
    playableDeviceIds,
    availableDeviceCount: devices.length,
    hasActiveDevice: devices.some((device) => Boolean(device?.is_active)),
  };
}

async function retryPlaybackAfterHostTokenRefresh(
  room,
  actorUserId,
  requestedDeviceId,
  trackUri,
) {
  if (!room?.hostUserId || !trackUri) {
    return null;
  }

  const refreshed = await ensureFreshSpotifySessionForUser(room.hostUserId, {
    minValidityMs: 0,
    forceRefresh: true,
  });

  if (!refreshed?.ok || !refreshed?.accessToken) {
    return null;
  }

  syncRoomHostSpotifySession({
    roomId: room.id,
    accessToken: refreshed.accessToken,
    refreshToken: refreshed.refreshToken,
    tokenExpiresAt: refreshed.expiresAt,
  });

  const playbackTarget = await resolveHostPlaybackTarget(
    room,
    actorUserId,
    requestedDeviceId,
  );

  const retryResult = await playSpotifyTrackOnTargets({
    accessToken: playbackTarget.accessToken,
    trackUri,
    candidateDeviceIds: playbackTarget.playableDeviceIds,
  });

  return {
    playbackTarget,
    spotifyResult: retryResult.spotifyResult,
    usedDeviceId: retryResult.usedDeviceId,
  };
}

async function checkSpotifyTokenHealth(accessToken) {
  const token = String(accessToken || "").trim();
  if (!token) {
    return { ok: false, status: 0, reason: "host-token-missing" };
  }

  try {
    const response = await fetch("https://api.spotify.com/v1/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.ok) {
      return { ok: true, status: response.status, reason: "ok" };
    }

    const reason = response.status === 401
      ? "spotify-auth-expired"
      : "spotify-token-unhealthy";
    return { ok: false, status: response.status, reason };
  } catch {
    return { ok: false, status: 0, reason: "spotify-token-health-network-failed" };
  }
}

async function resolveUsableHostAccessToken(room, actorUserId) {
  const credentials = await resolveHostPlaybackCredentials(room, actorUserId);
  const currentToken = String(credentials?.accessToken || "").trim();
  if (!currentToken) {
    return {
      accessToken: "",
      source: "missing",
      status: 0,
      reason: "host-token-missing",
    };
  }

  const currentHealth = await checkSpotifyTokenHealth(currentToken);
  if (currentHealth.ok || currentHealth.status !== 401) {
    return {
      accessToken: currentToken,
      source: "resolved",
      status: currentHealth.status,
      reason: currentHealth.reason,
    };
  }

  if (room?.hostUserId) {
    const refreshedHost = await ensureFreshSpotifySessionForUser(room.hostUserId, {
      minValidityMs: 0,
      forceRefresh: true,
    });

    if (refreshedHost?.ok && refreshedHost?.accessToken) {
      syncRoomHostSpotifySession({
        roomId: room.id,
        accessToken: refreshedHost.accessToken,
        refreshToken: refreshedHost.refreshToken,
        tokenExpiresAt: refreshedHost.expiresAt,
      });

      const refreshedHostHealth = await checkSpotifyTokenHealth(refreshedHost.accessToken);
      if (refreshedHostHealth.ok || refreshedHostHealth.status !== 401) {
        return {
          accessToken: refreshedHost.accessToken,
          source: "host-refresh",
          status: refreshedHostHealth.status,
          reason: refreshedHostHealth.reason,
        };
      }
    }
  }

  if (actorUserId) {
    const refreshedActor = await ensureFreshSpotifySessionForUser(actorUserId, {
      minValidityMs: 0,
      forceRefresh: true,
    });

    if (refreshedActor?.ok && refreshedActor?.accessToken) {
      const refreshedActorHealth = await checkSpotifyTokenHealth(refreshedActor.accessToken);
      if (refreshedActorHealth.ok || refreshedActorHealth.status !== 401) {
        return {
          accessToken: refreshedActor.accessToken,
          source: "actor-refresh",
          status: refreshedActorHealth.status,
          reason: refreshedActorHealth.reason,
        };
      }
    }
  }

  return {
    accessToken: "",
    source: "refresh-exhausted",
    status: 401,
    reason: "spotify-auth-expired",
  };
}

router.get("/:roomId/current-track", async (req, res) => {
  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const tokenResolution = await resolveUsableHostAccessToken(room, req.user?.sub);
  const accessToken = tokenResolution.accessToken;
  if (!accessToken) {
    logSpotifyRouteWarning({
      route: "current-track",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "token-resolution",
      reason: tokenResolution.reason,
      status: tokenResolution.status,
      source: tokenResolution.source,
    });

    return res.status(409).json({
      ok: false,
      message: "Host Spotify session missing. Ask the host to reconnect Spotify.",
      debug: buildSafeSpotifyDebug({
        route: "current-track",
        stage: "token-resolution",
        reason: tokenResolution.reason,
        status: tokenResolution.status,
        source: tokenResolution.source,
      }),
    });
  }

  const genres = pickGenres(room);
  const dominantMood = room?.vibe?.dominantMood || "chill";
  const existingIds = new Set([
    ...(room.queue || []).map((track) => track?.id).filter(Boolean),
    ...(room.trackHistoryIds || []).filter(Boolean),
  ]);

  async function runSearch(includeLimit) {
    const params = new URLSearchParams({
      q: genres.join(" "),
      type: "track",
      market: "US",
    });

    if (includeLimit) {
      params.set("limit", "20");
    }

    return fetch(`https://api.spotify.com/v1/search?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  }

  try {
    let response = await runSearch(true);

    if (response.status === 400) {
      const initialDetail = await response.text();
      if (initialDetail.toLowerCase().includes("invalid limit")) {
        response = await runSearch(false);
      } else {
        logSpotifyRouteWarning({
          route: "current-track",
          roomId: room.id,
          actorUserId: req.user?.sub,
          stage: "primary-search",
          reason: "spotify-search-failed",
          status: response.status,
          source: tokenResolution.source,
        });
        return res.status(502).json({
          ok: false,
          message: `Spotify search failed: ${initialDetail}`,
          debug: buildSafeSpotifyDebug({
            route: "current-track",
            stage: "primary-search",
            reason: "spotify-search-failed",
            status: response.status,
            source: tokenResolution.source,
          }),
        });
      }
    }

    if (response.status === 401) {
      logSpotifyRouteWarning({
        route: "current-track",
        roomId: room.id,
        actorUserId: req.user?.sub,
        stage: "primary-search",
        reason: "spotify-auth-expired",
        status: response.status,
        source: tokenResolution.source,
      });
      return res.status(401).json({
        ok: false,
        message: "Spotify access token expired. Please sign in again.",
        debug: buildSafeSpotifyDebug({
          route: "current-track",
          stage: "primary-search",
          reason: "spotify-auth-expired",
          status: response.status,
          source: tokenResolution.source,
        }),
      });
    }

    let tracks = [];

    if (!response.ok) {
      const detail = await response.text();
      const emergencyParams = new URLSearchParams({
        q: getEmergencyQueries(room).join(" "),
        type: "track",
        market: "US",
        limit: "20",
      });
      const emergencyResponse = await fetch(
        `https://api.spotify.com/v1/search?${emergencyParams.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (emergencyResponse.ok) {
        const emergencyPayload = await emergencyResponse.json();
        tracks = emergencyPayload?.tracks?.items || [];
      } else {
        logSpotifyRouteWarning({
          route: "current-track",
          roomId: room.id,
          actorUserId: req.user?.sub,
          stage: "emergency-search",
          reason: "spotify-search-failed",
          status: emergencyResponse.status,
          source: tokenResolution.source,
        });
        return res.status(200).json({
          ok: true,
          roomVibe: room.vibe,
          track: fallbackTracksByMood[dominantMood] || fallbackTracksByMood.chill,
          hasPreview: false,
          fallback: true,
          warning: `Spotify search failed: ${detail}`,
          debug: buildSafeSpotifyDebug({
            route: "current-track",
            stage: "emergency-search",
            reason: "spotify-search-failed",
            status: emergencyResponse.status,
            source: tokenResolution.source,
          }),
        });
      }
    } else {
      const payload = await response.json();
      tracks = payload?.tracks?.items || [];
    }

    if (tracks.length === 0) {
      return res.status(200).json({
        ok: true,
        roomVibe: room.vibe,
        track: fallbackTracksByMood[dominantMood] || fallbackTracksByMood.chill,
        hasPreview: false,
        fallback: true,
        warning: "No tracks found for current room vibe",
      });
    }

    const uniqueTracks = tracks
      .map(mapTrack)
      .filter((candidate) => candidate?.id && !existingIds.has(candidate.id));

    const previewTrack = uniqueTracks.find((candidate) => candidate.previewUrl);
    const selectedTrack = previewTrack || uniqueTracks[0] || null;

    if (!selectedTrack) {
      const current = toPublicRoom(room).playback.currentTrack;
      if (current?.id) {
        return res.status(200).json({
          ok: true,
          roomVibe: room.vibe,
          room: toPublicRoom(room),
          track: current,
          hasPreview: Boolean(current.previewUrl),
          warning: "No new unique tracks available from Spotify right now.",
        });
      }

      const fallbackTrack = pickFallbackTrack(room, existingIds);
      if (!fallbackTrack) {
        return res.status(409).json({
          ok: false,
          message: "No fresh track available right now. Try again later.",
          debug: buildSafeSpotifyDebug({
            route: "current-track",
            stage: "final-selection",
            reason: "no-fresh-track",
            status: 409,
            source: tokenResolution.source,
          }),
        });
      }

      const roomAfterFallback = addTrackToQueue({
        roomId: room.id,
        track: fallbackTrack,
      });

      emitRoomState(req, roomAfterFallback, "queue-track-added");
      return res.status(200).json({
        ok: true,
        roomVibe: roomAfterFallback.vibe,
        room: toPublicRoom(roomAfterFallback),
        track: fallbackTrack,
        hasPreview: Boolean(fallbackTrack.previewUrl),
        fallback: true,
      });
    }

    const roomAfterQueue = addTrackToQueue({
      roomId: room.id,
      track: selectedTrack,
    });

    emitRoomState(req, roomAfterQueue, "queue-track-added");

    return res.status(200).json({
      ok: true,
      roomVibe: roomAfterQueue.vibe,
      room: toPublicRoom(roomAfterQueue),
      track: selectedTrack,
      hasPreview: Boolean(selectedTrack.previewUrl),
    });
  } catch {
    logSpotifyRouteWarning({
      route: "current-track",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "search-catch",
      reason: "spotify-search-network-failed",
      status: 0,
      source: tokenResolution.source,
    });
    return res.status(200).json({
      ok: true,
      roomVibe: room.vibe,
      track: fallbackTracksByMood[dominantMood] || fallbackTracksByMood.chill,
      hasPreview: false,
      fallback: true,
      warning: "Unable to fetch Spotify track",
      debug: buildSafeSpotifyDebug({
        route: "current-track",
        stage: "search-catch",
        reason: "spotify-search-network-failed",
        status: 0,
        source: tokenResolution.source,
      }),
    });
  }
});

router.post("/:roomId/queue/add", async (req, res) => {
  const parsed = queueAddSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const strategy = parsed.data.strategy || "auto";
  const requestedCount = Math.max(
    1,
    Math.min(10, parsed.data.count || (strategy === "mood" ? 1 : 5)),
  );
  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const tokenResolution = await resolveUsableHostAccessToken(room, req.user?.sub);
  const accessToken = tokenResolution.accessToken;
  if (!accessToken) {
    logSpotifyRouteWarning({
      route: "queue/add",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "token-resolution",
      reason: tokenResolution.reason,
      status: tokenResolution.status,
      source: tokenResolution.source,
    });

    return res.status(409).json({
      ok: false,
      addedCount: 0,
      requestedCount,
      partial: false,
      reason: tokenResolution.reason || "host-token-missing",
      stage: "token-resolution",
      message: "Host Spotify session missing. Ask the host to reconnect Spotify.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add",
        stage: "token-resolution",
        reason: tokenResolution.reason,
        status: tokenResolution.status,
        source: tokenResolution.source,
      }),
    });
  }

  const spotifyFailures = createSpotifyFailureTracker();
  const queueCandidateStats = {
    total: 0,
    playable: 0,
  };

  const existingIds = buildQueueExclusionIds(room, {
    includeCurrentTrack: true,
    includeHistory: true,
    historyDepth: QUEUE_RECENT_WINDOW_DEPTH,
  });
  const queuePlan = await buildGeminiQueueQueries(room);
  const primaryQueries = Array.from(
    new Set([
      ...queuePlan.queries,
      ...getBaseMoodQueries(room),
      `${room?.vibe?.dominantMood || room?.theme || "chill"} latest songs`,
      `${room?.vibe?.dominantMood || room?.theme || "chill"} underrated songs`,
    ]),
  );
  const emergencyQueries = Array.from(
    new Set([...getEmergencyQueries(room), ...getBaseMoodQueries(room)]),
  );

  async function buildCandidates(excludeIds, useEmergency = false) {
    const searchCandidates = await searchMoodTracks({
      accessToken,
      queries: useEmergency ? emergencyQueries : primaryQueries,
      excludeIds,
      failureTracker: spotifyFailures,
    });
    const recommendationCandidates = await fetchRecommendationTracks({
      accessToken,
      room,
      excludeIds,
      failureTracker: spotifyFailures,
    });

    const deduped = dedupeTracksById([...searchCandidates, ...recommendationCandidates]);
    const playable = deduped.filter((track) => isPlayableTrack(track));
    queueCandidateStats.total += deduped.length;
    queueCandidateStats.playable += playable.length;
    return playable;
  }

  const freshExcludeIds = new Set(existingIds);
  const noRepeatIds = new Set(existingIds);
  let roomAfterQueue = room;
  const addedTracks = [];
  const selectedLanguageCounts = {};
  const selectionStages = [];
  const candidateCache = new Map();

  const ladderStages = [
    {
      key: "fresh-primary",
      label: "fresh-primary",
      excludeIds: freshExcludeIds,
      useEmergency: false,
    },
    {
      key: "fresh-emergency",
      label: "fresh-emergency",
      excludeIds: freshExcludeIds,
      useEmergency: true,
    },
    {
      key: "queue-primary",
      label: "queue-primary",
      excludeIds: noRepeatIds,
      useEmergency: false,
    },
    {
      key: "queue-emergency",
      label: "queue-emergency",
      excludeIds: noRepeatIds,
      useEmergency: true,
    },
  ];

  async function getCachedCandidates(stage) {
    if (!candidateCache.has(stage.key)) {
      const discovered = await buildCandidates(stage.excludeIds, stage.useEmergency);
      candidateCache.set(stage.key, discovered);
    }

    return candidateCache.get(stage.key) || [];
  }

  function removeTrackFromCachedCandidates(trackId) {
    for (const [key, rows] of candidateCache.entries()) {
      candidateCache.set(
        key,
        rows.filter((track) => track?.id !== trackId),
      );
    }
  }

  for (let index = 0; index < requestedCount; index += 1) {
    let safeTrack = null;
    let selectedStage = "fallback-curated";

    for (const stage of ladderStages) {
      const candidates = await getCachedCandidates(stage);
      const candidatePool = candidates.filter(
        (track) => (
          isPlayableTrack(track)
          && track?.id
          && !stage.excludeIds.has(track.id)
          && !noRepeatIds.has(track.id)
        ),
      );

      if (!candidatePool.length) {
        continue;
      }

      const ranked = rankQueueCandidates(candidatePool, roomAfterQueue, {
        strategy,
        selectedLanguageCounts,
      });

      const best = ranked[0]?.track || null;
      if (best?.id) {
        safeTrack = best;
        selectedStage = stage.label;
        break;
      }
    }

    if (!safeTrack) {
      safeTrack = pickFallbackTrack(roomAfterQueue, noRepeatIds);
    }

    if (!safeTrack || !isPlayableTrack(safeTrack) || noRepeatIds.has(safeTrack.id)) {
      selectionStages.push("unfilled");
      continue;
    }

    const previousQueueLength = Array.isArray(roomAfterQueue.queue)
      ? roomAfterQueue.queue.length
      : 0;
    const updatedRoom = addTrackToQueue({
      roomId: room.id,
      track: safeTrack,
    });

    if (!updatedRoom) {
      selectionStages.push("store-missing-room");
      continue;
    }

    const nextQueueLength = Array.isArray(updatedRoom.queue)
      ? updatedRoom.queue.length
      : 0;
    if (nextQueueLength <= previousQueueLength) {
      noRepeatIds.add(safeTrack.id);
      freshExcludeIds.add(safeTrack.id);
      removeTrackFromCachedCandidates(safeTrack.id);
      selectionStages.push("store-rejected-duplicate");
      continue;
    }

    roomAfterQueue = updatedRoom;
    addedTracks.push(safeTrack);
    selectionStages.push(selectedStage);

    const bucket = detectTrackLanguageBucket(safeTrack);
    selectedLanguageCounts[bucket] = Number(selectedLanguageCounts[bucket] || 0) + 1;

    freshExcludeIds.add(safeTrack.id);
    noRepeatIds.add(safeTrack.id);
    removeTrackFromCachedCandidates(safeTrack.id);
  }

  if (!addedTracks.length) {
    const queueFailureReason = queueCandidateStats.total > 0 && queueCandidateStats.playable === 0
      ? "queue-no-playable-candidate"
      : "queue-no-unique-track";
    logSpotifyRouteWarning({
      route: "queue/add",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "candidate-selection",
      reason: queueFailureReason,
      status: 409,
      source: tokenResolution.source,
      tracker: spotifyFailures,
    });

    return res.status(409).json({
      ok: false,
      addedCount: 0,
      requestedCount,
      partial: false,
      reason: queueFailureReason,
      stage: "candidate-selection",
      message: "No unique new track available right now for this room. Try a mood update or search/link add.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add",
        stage: "candidate-selection",
        reason: queueFailureReason,
        status: 409,
        source: tokenResolution.source,
        tracker: spotifyFailures,
      }),
    });
  }

  emitRoomState(req, roomAfterQueue, "queue-track-added");

  const languageMix = Object.fromEntries(
    Object.entries(selectedLanguageCounts).sort((a, b) => b[1] - a[1]),
  );

  return res.status(200).json({
    ok: true,
    room: toPublicRoom(roomAfterQueue),
    track: addedTracks[0],
    tracks: addedTracks,
    addedCount: addedTracks.length,
    requestedCount,
    partial: addedTracks.length < requestedCount,
    reason: addedTracks.length < requestedCount ? "queue-partial-add" : "queue-add-ok",
    stage: addedTracks.length < requestedCount ? "candidate-selection-partial" : "candidate-selection",
    recommendationSource: queuePlan.source,
    strategy,
    selectionStages,
    languageMix,
  });
});

router.post("/:roomId/queue/add-search", async (req, res) => {
  const parsed = queueSearchSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const tokenResolution = await resolveUsableHostAccessToken(room, req.user?.sub);
  const accessToken = tokenResolution.accessToken;
  if (!accessToken) {
    logSpotifyRouteWarning({
      route: "queue/add-search",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "token-resolution",
      reason: tokenResolution.reason,
      status: tokenResolution.status,
      source: tokenResolution.source,
    });

    return res.status(409).json({
      ok: false,
      message: "Host Spotify session missing. Ask the host to reconnect Spotify.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add-search",
        stage: "token-resolution",
        reason: tokenResolution.reason,
        status: tokenResolution.status,
        source: tokenResolution.source,
      }),
    });
  }

  const spotifyFailures = createSpotifyFailureTracker();

  const existingIds = new Set([
    ...(room.queue || []).map((track) => track?.id).filter(Boolean),
    ...(room.trackHistoryIds || []).filter(Boolean),
  ]);
  const searchResult = await searchFirstSpotifyTrack({
    accessToken,
    query: parsed.data.query,
    excludeIds: existingIds,
    includeMeta: true,
    failureTracker: spotifyFailures,
  });
  const selectedTrack = searchResult.track;

  const fallbackTrackId = extractSpotifyTrackId(parsed.data.query);
  const fallbackResult = !selectedTrack && fallbackTrackId
    ? await fetchSpotifyTrackById({
      accessToken,
      trackId: fallbackTrackId,
      includeMeta: true,
      failureTracker: spotifyFailures,
    })
    : null;
  const fallbackTrack = selectedTrack || fallbackResult?.track || null;

  if (!fallbackTrack) {
    const debugReason = fallbackResult?.reason || searchResult.reason || "spotify-search-empty";
    const debugStatus = fallbackResult?.status || searchResult.status || 404;
    logSpotifyRouteWarning({
      route: "queue/add-search",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "search-track",
      reason: debugReason,
      status: debugStatus,
      source: tokenResolution.source,
      tracker: spotifyFailures,
    });

    return res.status(404).json({
      ok: false,
      message: "No matching track found for your search.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add-search",
        stage: "search-track",
        reason: debugReason,
        status: debugStatus,
        source: tokenResolution.source,
        tracker: spotifyFailures,
      }),
    });
  }

  if (existingIds.has(fallbackTrack.id)) {
    return res.status(409).json({
      ok: false,
      message: "This track was already added earlier in this room. Try a different song.",
    });
  }

  const roomAfterQueue = addTrackToQueue({
    roomId: room.id,
    track: fallbackTrack,
  });

  emitRoomState(req, roomAfterQueue, "queue-track-added-search");
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(roomAfterQueue),
    track: fallbackTrack,
    source: "search",
  });
});

router.post("/:roomId/queue/add-link", async (req, res) => {
  const parsed = queueLinkSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const tokenResolution = await resolveUsableHostAccessToken(room, req.user?.sub);
  const accessToken = tokenResolution.accessToken;
  if (!accessToken) {
    logSpotifyRouteWarning({
      route: "queue/add-link",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "token-resolution",
      reason: tokenResolution.reason,
      status: tokenResolution.status,
      source: tokenResolution.source,
    });

    return res.status(409).json({
      ok: false,
      message: "Host Spotify session missing. Ask the host to reconnect Spotify.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add-link",
        stage: "token-resolution",
        reason: tokenResolution.reason,
        status: tokenResolution.status,
        source: tokenResolution.source,
      }),
    });
  }

  const spotifyFailures = createSpotifyFailureTracker();

  const trackId = extractSpotifyTrackId(parsed.data.spotifyUrl);
  if (!trackId) {
    return res.status(400).json({
      ok: false,
      message: "Invalid Spotify track link or URI.",
    });
  }

  const trackResult = await fetchSpotifyTrackById({
    accessToken,
    trackId,
    includeMeta: true,
    failureTracker: spotifyFailures,
  });
  const selectedTrack = trackResult.track;
  if (!selectedTrack) {
    logSpotifyRouteWarning({
      route: "queue/add-link",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "link-track-fetch",
      reason: trackResult.reason,
      status: trackResult.status,
      source: tokenResolution.source,
      tracker: spotifyFailures,
    });

    return res.status(404).json({
      ok: false,
      message: "Spotify track could not be fetched from the provided link.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add-link",
        stage: "link-track-fetch",
        reason: trackResult.reason,
        status: trackResult.status,
        source: tokenResolution.source,
        tracker: spotifyFailures,
      }),
    });
  }

  const existingIds = new Set([
    ...(room.queue || []).map((track) => track?.id).filter(Boolean),
    ...(room.trackHistoryIds || []).filter(Boolean),
  ]);

  if (existingIds.has(selectedTrack.id)) {
    return res.status(409).json({
      ok: false,
      message: "This track was already added earlier in this room. Paste a new track link.",
    });
  }

  const roomAfterQueue = addTrackToQueue({
    roomId: room.id,
    track: selectedTrack,
  });

  emitRoomState(req, roomAfterQueue, "queue-track-added-link");
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(roomAfterQueue),
    track: selectedTrack,
    source: "link",
  });
});

router.post("/:roomId/host-device", (req, res) => {
  const parsed = hostDeviceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const { room, error } = setHostPlaybackDevice({
    roomId: req.params.roomId,
    actorUserId: req.user?.sub,
    deviceId: parsed.data.deviceId,
  });

  if (!room) {
    return res.status(error === "Room not found" ? 404 : 403).json({
      ok: false,
      message: error || "Unable to register playback device",
    });
  }

  emitRoomState(req, room, "host-device-registered");
  return res.status(200).json({ ok: true, room: toPublicRoom(room) });
});

router.post("/:roomId/play", async (req, res) => {
  const parsed = playSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const actorName = req.user?.displayName || "guest";
  let room = setPlaybackState({
    roomId: req.params.roomId,
    actorName,
    isPlaying: true,
    trackId: parsed.data.trackId,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  if (parsed.data.deviceId) {
    setHostPlaybackDevice({
      roomId: room.id,
      actorUserId: room.hostUserId || req.user?.sub,
      deviceId: parsed.data.deviceId,
    });
  }

  let currentTrack = toPublicRoom(room).playback.currentTrack;
  if (!currentTrack?.uri) {
    const playableTrack = (room.queue || []).find((track) => track?.uri);
    if (playableTrack?.id) {
      const switched = setPlaybackState({
        roomId: req.params.roomId,
        actorName,
        isPlaying: true,
        trackId: playableTrack.id,
      });
      if (switched) {
        room = switched;
        currentTrack = toPublicRoom(room).playback.currentTrack;
      }
    }
  }
  let spotifyResult = { ok: false, skipped: true, reason: "track-missing" };
  let playbackTarget = await resolveHostPlaybackTarget(
    room,
    req.user?.sub,
    parsed.data.deviceId,
  );

  if (playbackTarget.deviceId && playbackTarget.deviceId !== room.hostSpotifyDeviceId) {
    setHostPlaybackDevice({
      roomId: room.id,
      actorUserId: room.hostUserId || req.user?.sub,
      deviceId: playbackTarget.deviceId,
    });
  }

  if (currentTrack?.uri) {
    const firstTry = await playSpotifyTrackOnTargets({
      accessToken: playbackTarget.accessToken,
      trackUri: currentTrack.uri,
      candidateDeviceIds: playbackTarget.playableDeviceIds,
    });
    spotifyResult = firstTry.spotifyResult;

    if (!spotifyResult.ok && spotifyResult.reason === "no-active-device") {
      playbackTarget = await resolveHostPlaybackTarget(
        room,
        req.user?.sub,
        playbackTarget?.deviceId || parsed.data.deviceId,
      );

      const retry = await playSpotifyTrackOnTargets({
        accessToken: playbackTarget.accessToken,
        trackUri: currentTrack.uri,
        candidateDeviceIds: playbackTarget.playableDeviceIds,
      });
      spotifyResult = retry.spotifyResult;

      if (retry.usedDeviceId && retry.usedDeviceId !== room.hostSpotifyDeviceId) {
        setHostPlaybackDevice({
          roomId: room.id,
          actorUserId: room.hostUserId || req.user?.sub,
          deviceId: retry.usedDeviceId,
        });
      }
    } else if (firstTry.usedDeviceId && firstTry.usedDeviceId !== room.hostSpotifyDeviceId) {
      setHostPlaybackDevice({
        roomId: room.id,
        actorUserId: room.hostUserId || req.user?.sub,
        deviceId: firstTry.usedDeviceId,
      });
    }

    if (
      !spotifyResult.ok &&
      (spotifyResult.reason === "spotify-auth-expired" ||
        spotifyResult.reason === "host-token-missing" ||
        spotifyResult.reason === "missing-playback-input")
    ) {
      const refreshed = await retryPlaybackAfterHostTokenRefresh(
        room,
        req.user?.sub,
        playbackTarget?.deviceId || parsed.data.deviceId,
        currentTrack.uri,
      );

      if (refreshed) {
        playbackTarget = refreshed.playbackTarget;
        spotifyResult = refreshed.spotifyResult;

        if (refreshed.usedDeviceId && refreshed.usedDeviceId !== room.hostSpotifyDeviceId) {
          setHostPlaybackDevice({
            roomId: room.id,
            actorUserId: room.hostUserId || req.user?.sub,
            deviceId: refreshed.usedDeviceId,
          });
        }
      }
    }

    if (!spotifyResult.ok && spotifyResult.reason === "track-unplayable") {
      const alternates = collectPlayableQueueTracks(room, currentTrack.id).slice(1, 8);

      for (const alternate of alternates) {
        const switched = setPlaybackState({
          roomId: req.params.roomId,
          actorName,
          isPlaying: true,
          trackId: alternate.id,
        });

        if (!switched) {
          continue;
        }

        room = switched;
        currentTrack = toPublicRoom(room).playback.currentTrack || alternate;
        playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub, playbackTarget.deviceId);

        const retryAlternate = await playSpotifyTrackOnTargets({
          accessToken: playbackTarget.accessToken,
          trackUri: currentTrack.uri,
          candidateDeviceIds: playbackTarget.playableDeviceIds,
        });

        spotifyResult = retryAlternate.spotifyResult;
        if (retryAlternate.usedDeviceId && retryAlternate.usedDeviceId !== room.hostSpotifyDeviceId) {
          setHostPlaybackDevice({
            roomId: room.id,
            actorUserId: room.hostUserId || req.user?.sub,
            deviceId: retryAlternate.usedDeviceId,
          });
        }

        if (spotifyResult.ok) {
          break;
        }
      }
    }
  }

  emitRoomState(req, room, "playback-play");
  const normalizedSpotifyResult = normalizePlaybackResult({
    spotifyResult,
    playbackTarget,
    room,
    currentTrack,
  });
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(room),
    spotify: {
      ...normalizedSpotifyResult,
      deviceId: playbackTarget?.deviceId || "",
      availableDeviceCount: playbackTarget?.availableDeviceCount || 0,
      hasActiveDevice: Boolean(playbackTarget?.hasActiveDevice),
    },
  });
});

router.post("/:roomId/pause", async (req, res) => {
  const actorName = req.user?.displayName || "guest";
  const room = setPlaybackState({
    roomId: req.params.roomId,
    actorName,
    isPlaying: false,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub);
  const spotifyResult = await callSpotifyPlayback(playbackTarget, "pause", "PUT");
  emitRoomState(req, room, "playback-pause");

  return res.status(200).json({
    ok: true,
    room: toPublicRoom(room),
    spotify: {
      ...spotifyResult,
      deviceId: playbackTarget?.deviceId || "",
      availableDeviceCount: playbackTarget?.availableDeviceCount || 0,
      hasActiveDevice: Boolean(playbackTarget?.hasActiveDevice),
    },
  });
});

router.post("/:roomId/next", async (req, res) => {
  const actorName = req.user?.displayName || "guest";
  let room = advanceToNextTrack({
    roomId: req.params.roomId,
    actorName,
    autoPlay: true,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  let currentTrack = toPublicRoom(room).playback.currentTrack;
  let spotifyResult = { ok: false, skipped: true, reason: "track-missing" };
  let playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub);

  if (playbackTarget.deviceId && playbackTarget.deviceId !== room.hostSpotifyDeviceId) {
    setHostPlaybackDevice({
      roomId: room.id,
      actorUserId: room.hostUserId || req.user?.sub,
      deviceId: playbackTarget.deviceId,
    });
  }

  if (currentTrack?.uri) {
    const firstTry = await playSpotifyTrackOnTargets({
      accessToken: playbackTarget.accessToken,
      trackUri: currentTrack.uri,
      candidateDeviceIds: playbackTarget.playableDeviceIds,
    });
    spotifyResult = firstTry.spotifyResult;

    if (!spotifyResult.ok && spotifyResult.reason === "no-active-device") {
      playbackTarget = await resolveHostPlaybackTarget(
        room,
        req.user?.sub,
        playbackTarget?.deviceId,
      );

      const retry = await playSpotifyTrackOnTargets({
        accessToken: playbackTarget.accessToken,
        trackUri: currentTrack.uri,
        candidateDeviceIds: playbackTarget.playableDeviceIds,
      });
      spotifyResult = retry.spotifyResult;

      if (retry.usedDeviceId && retry.usedDeviceId !== room.hostSpotifyDeviceId) {
        setHostPlaybackDevice({
          roomId: room.id,
          actorUserId: room.hostUserId || req.user?.sub,
          deviceId: retry.usedDeviceId,
        });
      }
    } else if (firstTry.usedDeviceId && firstTry.usedDeviceId !== room.hostSpotifyDeviceId) {
      setHostPlaybackDevice({
        roomId: room.id,
        actorUserId: room.hostUserId || req.user?.sub,
        deviceId: firstTry.usedDeviceId,
      });
    }

    if (
      !spotifyResult.ok &&
      (spotifyResult.reason === "spotify-auth-expired" ||
        spotifyResult.reason === "host-token-missing" ||
        spotifyResult.reason === "missing-playback-input")
    ) {
      const refreshed = await retryPlaybackAfterHostTokenRefresh(
        room,
        req.user?.sub,
        playbackTarget?.deviceId,
        currentTrack.uri,
      );

      if (refreshed) {
        playbackTarget = refreshed.playbackTarget;
        spotifyResult = refreshed.spotifyResult;

        if (refreshed.usedDeviceId && refreshed.usedDeviceId !== room.hostSpotifyDeviceId) {
          setHostPlaybackDevice({
            roomId: room.id,
            actorUserId: room.hostUserId || req.user?.sub,
            deviceId: refreshed.usedDeviceId,
          });
        }
      }
    }

    if (!spotifyResult.ok && spotifyResult.reason === "track-unplayable") {
      const alternates = collectPlayableQueueTracks(room, currentTrack.id).slice(1, 8);

      for (const alternate of alternates) {
        const switched = setPlaybackState({
          roomId: req.params.roomId,
          actorName,
          isPlaying: true,
          trackId: alternate.id,
        });

        if (!switched) {
          continue;
        }

        room = switched;
        currentTrack = toPublicRoom(room).playback.currentTrack || alternate;
        playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub, playbackTarget.deviceId);

        const retryAlternate = await playSpotifyTrackOnTargets({
          accessToken: playbackTarget.accessToken,
          trackUri: currentTrack.uri,
          candidateDeviceIds: playbackTarget.playableDeviceIds,
        });

        spotifyResult = retryAlternate.spotifyResult;
        if (retryAlternate.usedDeviceId && retryAlternate.usedDeviceId !== room.hostSpotifyDeviceId) {
          setHostPlaybackDevice({
            roomId: room.id,
            actorUserId: room.hostUserId || req.user?.sub,
            deviceId: retryAlternate.usedDeviceId,
          });
        }

        if (spotifyResult.ok) {
          break;
        }
      }
    }
  }

  emitRoomState(req, room, "playback-next");
  const normalizedSpotifyResult = normalizePlaybackResult({
    spotifyResult,
    playbackTarget,
    room,
    currentTrack,
  });
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(room),
    spotify: {
      ...normalizedSpotifyResult,
      deviceId: playbackTarget?.deviceId || "",
      availableDeviceCount: playbackTarget?.availableDeviceCount || 0,
      hasActiveDevice: Boolean(playbackTarget?.hasActiveDevice),
    },
  });
});

router.post("/:roomId/volume", async (req, res) => {
  const parsed = volumeSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const actorName = req.user?.displayName || "guest";
  const room = setPlaybackState({
    roomId: req.params.roomId,
    actorName,
    volume: parsed.data.volume,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub);
  const spotifyResult = await callSpotifyPlayback(
    playbackTarget,
    `volume?volume_percent=${encodeURIComponent(String(room.playback.volume))}`,
    "PUT",
  );

  emitRoomState(req, room, "playback-volume");
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(room),
    spotify: {
      ...spotifyResult,
      deviceId: playbackTarget?.deviceId || "",
      availableDeviceCount: playbackTarget?.availableDeviceCount || 0,
      hasActiveDevice: Boolean(playbackTarget?.hasActiveDevice),
    },
  });
});

router.post("/:roomId/vote", (req, res) => {
  const parsed = voteSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const actorName = req.user?.displayName || "guest";
  const room = voteTrack({
    roomId: req.params.roomId,
    actorName,
    trackId: parsed.data.trackId,
    vote: parsed.data.vote,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  emitRoomState(req, room, "track-vote");
  return res.status(200).json({ ok: true, room: toPublicRoom(room) });
});

export default router;
