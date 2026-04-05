import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BottomNavBar, QRCodeModal, TopAppBar } from "../components/shared";
import { useRoomState } from "../hooks";
import {
  addTrackToRoomQueue,
  addTrackToRoomQueueByLink,
  addTrackToRoomQueueByQuery,
  pauseRoom,
  playNextRoomTrack,
  playRoom,
  registerHostDevice,
  removeTrackFromRoomQueue,
  setRoomVolume,
  voteRoomTrack,
} from "../lib/api";
import { getSpotifyLoginUrl } from "../lib/auth";
import { MOOD_META, normalizeMoodValue } from "../lib/moods";
import { resolvePublicAppOrigin } from "../lib/runtime";
import { clearSession, readSession, saveSession } from "../lib/session";
import musicRoomFallbackImage from "../assets/hero.png";

const avatarPool = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuABe19ZUfnj5s3Thb9rs-zANHcYIoLINynyolejcvQ-YTJ9S4MCeX1OWjOk-f0I8OYxmm5XbZ3bk1LESDl9JleWG5gQ9YGoim3f2PmYMrPPcujwYDn4oKmNXAxAtOaMtEWYmGuud4zqfYHTrGUdeDbJVo4KKdC30dlJByEXyFeaCH_mpKSNKeqU1ihBJ_PGci7XcsGoEIuuWLMa-QyGY82hArfMUbScKo_-TE4sDpLFfXOnxQg8AWFrzcSx14C1KgF0XyjCL_lpYFU",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDrHgzW9Dcj9YoRRrjWbAq2oHaAsRfkh_XM-utU_W6ap7Al-u5DbwIMcLWplUsVUWLryYfiYmoMemGnmBODAAJ-IFtVXIe0-G1jLlwOAK4hr1eR2AUrifpfOYfaLMI9TWnB1QjHVcdD0QXNTvEZtYngi73gWH42G736SSS_IY9-dtsG3AjLWIQgAI62N-tJy8GWzx4rlRUGrOZ-eVkEWzIEkg2F0jaAegSpgRyHAHmvw-UFhQRMm5DOmQo6Q5eOzK5yMKO_Nd0bgBE",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuACDZUGTYEt3wH4Ccs2ajlB6ZOTTNq5kfTQwmd8959YgLvHsF9nE0_qop6YxiuvFBl1Zde56yLyTGLH8QPFYD_2N8Po9e0--ZQP5a5tgURxAqvp-zPQBBY1aZPN7ksyLYVaeQXrdZfzZbttSZ88k9lx4ALCfaf_vTEo0T8YoAUJ-UM_97w_vDKAnegHjlxs3ho-Kd5FeSp251puMdpsopC7NR3WiipIS5-wTsTa-jfrFDw-6HGidaZwOy5__XriBn6ul3uwGxKO9vE",
];

const DEFAULT_TRACK_IMAGE = musicRoomFallbackImage;

function formatTime(ms) {
  const safeMs = Math.max(0, Number(ms) || 0);
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function getTrackImage(track) {
  return (
    track?.albumImage ||
    track?.album?.images?.[0]?.url ||
    DEFAULT_TRACK_IMAGE
  );
}

function handleTrackImageError(event) {
  if (!event?.currentTarget) {
    return;
  }

  const element = event.currentTarget;
  if (element.src === DEFAULT_TRACK_IMAGE) {
    return;
  }

  element.src = DEFAULT_TRACK_IMAGE;
}

const MOOD_ADD_BUTTON_STYLES = {
  happy: "bg-gradient-to-r from-amber-400 to-yellow-300 text-black border-yellow-200/80 shadow-[0_0_24px_rgba(251,191,36,0.35)]",
  chill: "bg-gradient-to-r from-sky-500 to-cyan-400 text-slate-950 border-cyan-200/70 shadow-[0_0_24px_rgba(56,189,248,0.35)]",
  sad: "bg-gradient-to-r from-indigo-500 to-blue-500 text-white border-blue-200/50 shadow-[0_0_24px_rgba(99,102,241,0.32)]",
  hype: "bg-gradient-to-r from-rose-500 to-orange-500 text-white border-orange-200/60 shadow-[0_0_24px_rgba(244,63,94,0.36)]",
  focused: "bg-gradient-to-r from-slate-500 to-zinc-400 text-white border-zinc-200/40 shadow-[0_0_24px_rgba(161,161,170,0.28)]",
  romantic: "bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white border-fuchsia-200/60 shadow-[0_0_24px_rgba(217,70,239,0.34)]",
  nostalgic: "bg-gradient-to-r from-teal-500 to-emerald-400 text-slate-950 border-emerald-200/70 shadow-[0_0_24px_rgba(16,185,129,0.34)]",
  angry: "bg-gradient-to-r from-red-600 to-red-500 text-white border-red-200/45 shadow-[0_0_24px_rgba(239,68,68,0.36)]",
};

const SEARCH_ADD_COOLDOWN_SECONDS = 4;

function isHostSpotifyMissingMessage(message) {
  return /host spotify session missing/i.test(String(message || ""));
}

function isSpotifyRateLimitError(error) {
  const status = Number(error?.response?.status || 0);
  if (status === 429) {
    return true;
  }

  const reason = String(error?.response?.data?.debug?.reason || "").toLowerCase();
  const message = String(error?.response?.data?.message || error?.message || "").toLowerCase();
  return reason.includes("rate") || message.includes("rate limit") || message.includes("too many requests");
}

function isTriLanguageRetryableError(error) {
  const reason = String(error?.response?.data?.reason || "").toLowerCase();
  if (reason === "tri-language-incomplete") {
    return true;
  }

  return isSpotifyRateLimitError(error);
}

function waitForMs(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, Math.max(0, Number(ms) || 0));
  });
}

export default function MusicRoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const publicOrigin = resolvePublicAppOrigin();

  const { room, queue, participants, currentTrack: roomCurrentTrack, isHost, loading, error } = useRoomState(roomId);

  const [optimisticTrack, setOptimisticTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(70);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showAddTrackModal, setShowAddTrackModal] = useState(false);
  const [addTrackMode, setAddTrackMode] = useState("mood");
  const [moodAddVariant, setMoodAddVariant] = useState("single");
  const [addTrackInput, setAddTrackInput] = useState("");
  const [addTrackLoading, setAddTrackLoading] = useState(false);
  const [searchAddCooldown, setSearchAddCooldown] = useState(0);
  const [playbackActionLoading, setPlaybackActionLoading] = useState(false);
  const [showTrackTransition, setShowTrackTransition] = useState(false);
  const [trackTransitionText, setTrackTransitionText] = useState("Switching tracks...");
  const [removingTrackIds, setRemovingTrackIds] = useState({});
  const [localError, setLocalError] = useState("");
  const [userVotes, setUserVotes] = useState({});
  const [spotifyReconnectNotice, setSpotifyReconnectNotice] = useState("");

  const spotifyLoginUrl = getSpotifyLoginUrl();

  const deviceIdRef = useRef(null);
  const volumeTimeoutRef = useRef(null);
  const progressTickerRef = useRef(null);
  const optimisticTrackTimeoutRef = useRef(null);
  const trackTransitionTimeoutRef = useRef(null);
  const autoSeedRoomRef = useRef("");
  const autoAdvanceRef = useRef({
    inFlight: false,
    lastTrackId: "",
    lastAttemptAt: 0,
  });

  const displayTrack = optimisticTrack || roomCurrentTrack || room?.playback?.currentTrack || queue?.[0] || null;
  const reconnectNeeded = Boolean(
    spotifyReconnectNotice || isHostSpotifyMissingMessage(localError),
  );
  const spotifyStatusText = reconnectNeeded ? "Reconnect Needed" : "Connected";
  const displayQueue = useMemo(() => {
    const activeTrackId = String(displayTrack?.id || "");
    return (queue || []).filter((track) => String(track?.id || "") !== activeTrackId);
  }, [queue, displayTrack]);

  const participantRows = useMemo(() => {
    const names = Array.isArray(participants) ? participants : [];
    return names.map((name, index) => {
      const normalizedName = String(name || "").trim();
      const safeName = ["guest", "listener"].includes(normalizedName.toLowerCase())
        ? "Listener"
        : normalizedName || "Listener";
      const mood = normalizeMoodValue(room?.moodsByUser?.[name]?.mood) || "chill";
      return {
        name: safeName,
        mood,
        avatar: avatarPool[index % avatarPool.length],
        isHost: normalizedName === room?.hostUser,
      };
    });
  }, [participants, room]);

  useEffect(() => {
    if (!room?.id) {
      return;
    }

    const currentSession = readSession() || {};
    const previousRoomId = String(currentSession?.roomId || "").trim();
    const nextRoomId = String(room.id || "").trim();
    const nextRoomCode = String(room?.code || currentSession?.roomCode || "").trim();
    const nextUserName = String(currentSession?.userName || "listener").trim() || "listener";

    if (previousRoomId === nextRoomId && String(currentSession?.roomCode || "") === nextRoomCode) {
      return;
    }

    saveSession({
      roomId: nextRoomId,
      roomCode: nextRoomCode,
      userName: nextUserName,
    });
  }, [room?.id, room?.code]);

  useEffect(() => {
    if (typeof room?.playback?.isPlaying === "boolean") {
      setIsPlaying(room.playback.isPlaying);
    }

    if (typeof room?.playback?.volume === "number") {
      setVolume(room.playback.volume);
    }

    if (typeof room?.playback?.positionMs === "number") {
      setProgress(room.playback.positionMs);
    }

    if (typeof room?.playback?.durationMs === "number") {
      setDuration(room.playback.durationMs);
    }
  }, [room]);

  useEffect(() => {
    const roomTrackId = String(roomCurrentTrack?.id || "");
    const optimisticTrackId = String(optimisticTrack?.id || "");
    if (!optimisticTrackId) {
      return;
    }

    if (roomTrackId && roomTrackId === optimisticTrackId) {
      setOptimisticTrack(null);
      if (optimisticTrackTimeoutRef.current) {
        clearTimeout(optimisticTrackTimeoutRef.current);
        optimisticTrackTimeoutRef.current = null;
      }
    }
  }, [roomCurrentTrack, optimisticTrack]);

  useEffect(() => {
    if (progressTickerRef.current) {
      clearInterval(progressTickerRef.current);
      progressTickerRef.current = null;
    }

    if (!isPlaying) {
      return undefined;
    }

    progressTickerRef.current = setInterval(() => {
      setProgress((previous) => {
        const next = previous + 250;
        if (duration > 0) {
          return Math.min(next, duration);
        }

        return next;
      });
    }, 250);

    return () => {
      if (progressTickerRef.current) {
        clearInterval(progressTickerRef.current);
        progressTickerRef.current = null;
      }
    };
  }, [isPlaying, duration]);

  useEffect(() => {
    return () => {
      if (progressTickerRef.current) {
        clearInterval(progressTickerRef.current);
      }

      if (optimisticTrackTimeoutRef.current) {
        clearTimeout(optimisticTrackTimeoutRef.current);
      }

      if (trackTransitionTimeoutRef.current) {
        clearTimeout(trackTransitionTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (searchAddCooldown <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setSearchAddCooldown((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [searchAddCooldown]);

  const showTransitionOverlay = useCallback((text = "Switching tracks...", durationMs = 950) => {
    setTrackTransitionText(String(text || "Switching tracks..."));
    setShowTrackTransition(true);

    if (trackTransitionTimeoutRef.current) {
      clearTimeout(trackTransitionTimeoutRef.current);
    }

    trackTransitionTimeoutRef.current = setTimeout(() => {
      setShowTrackTransition(false);
      trackTransitionTimeoutRef.current = null;
    }, Math.max(300, Number(durationMs) || 950));
  }, []);

  useEffect(() => {
    if (!roomId || !room || loading || !isHost) {
      return;
    }

    const hasQueue = Array.isArray(queue) && queue.length > 0;
    const hasCurrentTrack = Boolean(roomCurrentTrack?.id || room?.playback?.currentTrack?.id);
    if (hasQueue || hasCurrentTrack) {
      return;
    }

    if (autoSeedRoomRef.current === roomId) {
      return;
    }

    autoSeedRoomRef.current = roomId;

    const seedQueue = async () => {
      try {
        await addTrackToRoomQueue(roomId, "mood", 1, "default", {
          instant: true,
          timeoutMs: 8000,
        });
      } catch (err) {
        setLocalError(
          err?.response?.data?.message
            || "Could not load default mood songs automatically. Use Add Track to continue.",
        );
      }
    };

    seedQueue();
  }, [roomId, room, loading, isHost, queue, roomCurrentTrack]);

  useEffect(() => {
    if (!isHost || !roomId) {
      return;
    }

    const registerDevice = async () => {
      try {
        const deviceId = localStorage.getItem("spotify-device-id");
        if (!deviceId) {
          return;
        }

        deviceIdRef.current = deviceId;
        await registerHostDevice(roomId, deviceId);
      } catch {
        // Non-blocking; host can still use room controls.
      }
    };

    registerDevice();
  }, [isHost, roomId]);

  useEffect(() => {
    if (!isHost || !roomId || !isPlaying) {
      return;
    }

    const activeTrackId = String(displayTrack?.id || "").trim();
    const hasUpcoming = displayQueue.length > 0;
    const safeDuration = Number(duration) || 0;
    const safeProgress = Number(progress) || 0;

    if (!activeTrackId || !hasUpcoming || safeDuration <= 0) {
      return;
    }

    // Trigger only when playback is effectively at the end of the current song.
    if (safeProgress < safeDuration - 500) {
      return;
    }

    const guard = autoAdvanceRef.current;
    const now = Date.now();
    if (guard.inFlight) {
      return;
    }

    if (guard.lastTrackId === activeTrackId && now - guard.lastAttemptAt < 4000) {
      return;
    }

    guard.inFlight = true;
    guard.lastTrackId = activeTrackId;
    guard.lastAttemptAt = now;

    showTransitionOverlay("Up next...", 900);

    playNextRoomTrack(roomId)
      .then(() => {
        setLocalError("");
      })
      .catch((err) => {
        setLocalError(err?.response?.data?.message || "Could not auto-play the next track");
      })
      .finally(() => {
        autoAdvanceRef.current.inFlight = false;
      });
  }, [
    isHost,
    roomId,
    isPlaying,
    displayTrack?.id,
    displayQueue.length,
    duration,
    progress,
    showTransitionOverlay,
  ]);

  const handlePlayPause = async () => {
    if (!isHost || !roomId) {
      return;
    }

    setPlaybackActionLoading(true);

    try {
      if (isPlaying) {
        setIsPlaying(false);
        await pauseRoom(roomId);
        return;
      }

      const trackId = displayTrack?.id || displayQueue[0]?.id;
      if (!trackId) {
        setLocalError("No playable track available.");
        return;
      }

      setIsPlaying(true);
      await playRoom(roomId, trackId, deviceIdRef.current || undefined);
      setLocalError("");
    } catch (err) {
      setIsPlaying((previous) => !previous);
      setLocalError(err?.response?.data?.message || "Playback control failed");
    } finally {
      setPlaybackActionLoading(false);
    }
  };

  const handleSkip = async () => {
    if (!isHost || !roomId) {
      return;
    }

    const optimisticNextTrack = displayQueue[0] || null;
    showTransitionOverlay("Loading next song...", 1200);
    if (optimisticNextTrack?.id) {
      setOptimisticTrack(optimisticNextTrack);
      setProgress(0);
      setDuration(Number(optimisticNextTrack.durationMs) || 0);
      setIsPlaying(true);

      if (optimisticTrackTimeoutRef.current) {
        clearTimeout(optimisticTrackTimeoutRef.current);
      }

      optimisticTrackTimeoutRef.current = setTimeout(() => {
        setOptimisticTrack(null);
        optimisticTrackTimeoutRef.current = null;
      }, 3000);
    }

    try {
      await playNextRoomTrack(roomId);
      setLocalError("");
    } catch (err) {
      setOptimisticTrack(null);
      setLocalError(err?.response?.data?.message || "Skip failed");
    }
  };

  const handleVolumeChange = useCallback(
    (newVolume) => {
      const value = Math.max(0, Math.min(100, Number(newVolume) || 0));
      setVolume(value);

      if (volumeTimeoutRef.current) {
        clearTimeout(volumeTimeoutRef.current);
      }

      volumeTimeoutRef.current = setTimeout(async () => {
        if (!isHost || !roomId) {
          return;
        }

        try {
          await setRoomVolume(roomId, value);
        } catch {
          // Keep local slider responsive even if API call fails.
        }
      }, 350);
    },
    [isHost, roomId],
  );

  const handleVote = async (trackId, voteType) => {
    if (!roomId || !trackId) {
      return;
    }

    try {
      const vote = voteType === "upvote" ? "dope" : "drop";
      const response = await voteRoomTrack(roomId, { trackId, vote });
      setUserVotes((prev) => ({ ...prev, [trackId]: voteType }));

      if (response?.autoSkipped || response?.autoAdvancedByDope) {
        showTransitionOverlay("Crowd vote triggered next song...", 1200);
      }

      setLocalError("");
    } catch (err) {
      setLocalError(err?.response?.data?.message || "Vote failed");
    }
  };

  const handleAddTrack = async () => {
    if (!roomId) {
      return;
    }

    if (addTrackMode !== "mood" && !addTrackInput.trim()) {
      setLocalError("Please enter a value.");
      return;
    }

    setAddTrackLoading(true);
    setLocalError("");

    try {
      let response = null;
      if (addTrackMode === "mood") {
        if (moodAddVariant === "tri") {
          try {
            response = await addTrackToRoomQueue(roomId, "mood", 3, "tri-language");
          } catch (firstTriError) {
            if (!isTriLanguageRetryableError(firstTriError)) {
              throw firstTriError;
            }

            setLocalError("Fetching 3-language pack... retrying in 2s...");
            await waitForMs(2000);
            response = await addTrackToRoomQueue(roomId, "mood", 3, "tri-language");
          }
        } else {
          response = await addTrackToRoomQueue(roomId, "mood", 1, "default");
        }
      } else if (addTrackMode === "search") {
        if (searchAddCooldown > 0) {
          setLocalError(`Please wait ${searchAddCooldown}s before searching again.`);
          return;
        }

        const query = addTrackInput.trim();
        setSearchAddCooldown(SEARCH_ADD_COOLDOWN_SECONDS);
        try {
          response = await addTrackToRoomQueueByQuery(roomId, query);
        } catch (firstSearchError) {
          if (!isSpotifyRateLimitError(firstSearchError)) {
            throw firstSearchError;
          }

          setLocalError("Spotify is rate limited. Retrying in 2s...");
          await waitForMs(2000);
          response = await addTrackToRoomQueueByQuery(roomId, query);
        }
      } else {
        response = await addTrackToRoomQueueByLink(roomId, addTrackInput.trim());
      }

      setLocalError("");

      const fallbackSource = String(response?.source || response?.recommendationSource || "").toLowerCase();
      if (fallbackSource.includes("fallback-no-spotify")) {
        const notice = "Host Spotify is not connected. Added fallback results. Reconnect Spotify for exact matching.";
        setSpotifyReconnectNotice(notice);
        setLocalError("");
      } else {
        setSpotifyReconnectNotice("");
      }

      setAddTrackInput("");
      setShowAddTrackModal(false);
    } catch (err) {
      let message = err?.response?.data?.message || err?.message || "Failed to add track";
      const reason = String(err?.response?.data?.reason || "").toLowerCase();
      if (addTrackMode === "mood" && moodAddVariant === "tri" && reason === "tri-language-incomplete") {
        message = "Could not fetch all 3 language tracks right now. Please retry in a moment.";
      }
      if (addTrackMode === "search" && isSpotifyRateLimitError(err)) {
        message = "Spotify is still rate limited. Please try again in a few seconds.";
      }
      setLocalError(
        message,
      );

      if (isHostSpotifyMissingMessage(message)) {
        setSpotifyReconnectNotice("Host Spotify is not connected. Reconnect Spotify to enable exact search and full mood recommendations.");
      } else {
        setSpotifyReconnectNotice("");
      }
    } finally {
      setAddTrackLoading(false);
    }
  };

  const handleReconnectSpotify = () => {
    if (typeof window === "undefined") {
      return;
    }

    setSpotifyReconnectNotice("");
    window.location.assign(spotifyLoginUrl);
  };

  const handleRemoveQueuedTrack = async (trackId) => {
    if (!roomId || !trackId) {
      return;
    }

    setLocalError("");
    setRemovingTrackIds((previous) => ({
      ...previous,
      [trackId]: true,
    }));

    try {
      await removeTrackFromRoomQueue(roomId, trackId);
    } catch (err) {
      setLocalError(err?.response?.data?.message || "Could not remove this track from queue");
    } finally {
      setRemovingTrackIds((previous) => {
        const next = { ...previous };
        delete next[trackId];
        return next;
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-on-surface-variant">Loading room...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <span className="material-symbols-outlined text-6xl text-error mb-4">error</span>
          <h2 className="text-2xl font-headline font-bold mb-2">Room Not Found</h2>
          <p className="text-on-surface-variant mb-6">{error}</p>
          <button
            onClick={() => {
              clearSession();
              navigate("/join-create");
            }}
            className="px-8 py-3 bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-bold rounded-full hover:scale-105 transition-all"
          >
            Back to Rooms
          </button>
        </div>
      </div>
    );
  }

  const dominantMood =
    normalizeMoodValue(room?.vibe?.dominantMood) ||
    normalizeMoodValue(room?.theme) ||
    "chill";
  const moodAddButtonStyle = MOOD_ADD_BUTTON_STYLES[dominantMood] || MOOD_ADD_BUTTON_STYLES.chill;
  const moodLabel = dominantMood.toUpperCase();
  const energy = Number(room?.vibe?.energy) || 50;
  const progressPercent = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div className="app-shell music-room-page font-body text-on-surface selection:bg-primary selection:text-on-primary min-h-screen" style={{ background: "radial-gradient(circle at 50% 0%, rgba(223, 142, 255, 0.08) 0%, rgba(14, 14, 15, 1) 70%)" }}>
      <TopAppBar
        navItems={[
          { label: "Home", to: "/" },
          { label: "My Rooms", to: "/my-rooms" },
          { label: "Mood", to: `/mood-selection/${roomId}` },
        ]}
        onQRClick={() => setShowQRModal(true)}
        onProfileClick={() => navigate("/login")}
      />

      <div className="fixed top-20 right-4 md:right-6 z-[70]">
        {reconnectNeeded ? (
          <button
            type="button"
            onClick={isHost ? handleReconnectSpotify : undefined}
            disabled={!isHost}
            className={`px-4 py-2 rounded-full border text-xs font-bold uppercase tracking-widest shadow-lg backdrop-blur-sm transition-all ${
              isHost
                ? "bg-amber-500/20 border-amber-300/50 text-amber-100 hover:scale-105"
                : "bg-amber-500/15 border-amber-300/30 text-amber-100/80 cursor-not-allowed"
            }`}
            title={isHost ? "Reconnect Spotify" : "Ask the host to reconnect Spotify"}
          >
            Spotify: {spotifyStatusText}
          </button>
        ) : (
          <div className="px-4 py-2 rounded-full border border-emerald-300/40 bg-emerald-500/20 text-emerald-100 text-xs font-bold uppercase tracking-widest shadow-lg backdrop-blur-sm">
            Spotify: {spotifyStatusText}
          </div>
        )}
      </div>

      <aside className="hidden xl:flex fixed left-0 top-0 h-full z-[60] flex-col p-6 bg-[#131314] w-72 rounded-r-[3rem] shadow-2xl shadow-black transition-all ease-in-out duration-300">
        <div className="flex flex-col gap-2 mt-20">
          <div className="flex items-center gap-4 p-4 mb-6">
            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-primary">
              <img alt="Host profile" className="w-full h-full object-cover" src={avatarPool[0]} />
            </div>
            <div>
              <div className="text-white font-black font-headline text-lg">{room?.name || "MusicRoom"}</div>
              <div className="text-on-surface-variant text-xs">{isHost ? "Host Controls" : "Participant Mode"}</div>
            </div>
          </div>
          <nav className="flex flex-col gap-2">
            <button type="button" className="flex items-center gap-4 px-6 py-4 text-[#df8eff] font-bold bg-[#262627] rounded-full transition-all ease-in-out duration-300 text-left">
              <span className="material-symbols-outlined">home</span>
              <span>Room</span>
            </button>
            <button type="button" className="flex items-center gap-4 px-6 py-4 text-[#adaaab] hover:text-white hover:bg-[#262627]/50 rounded-full transition-all ease-in-out duration-300 text-left" onClick={() => navigate("/my-rooms")}>
              <span className="material-symbols-outlined">door_open</span>
              <span>My Rooms</span>
            </button>
            <button type="button" className="flex items-center gap-4 px-6 py-4 text-[#adaaab] hover:text-white hover:bg-[#262627]/50 rounded-full transition-all ease-in-out duration-300 text-left" onClick={() => navigate(`/mood-selection/${roomId}`)}>
              <span className="material-symbols-outlined">tune</span>
              <span>Mood Settings</span>
            </button>
            {isHost && (
              <button type="button" className="flex items-center gap-4 px-6 py-4 text-[#adaaab] hover:text-white hover:bg-[#262627]/50 rounded-full transition-all ease-in-out duration-300 text-left" onClick={() => navigate(`/room/${roomId}/settings`)}>
                <span className="material-symbols-outlined">settings</span>
                <span>Room Settings</span>
              </button>
            )}
          </nav>
        </div>
      </aside>

      <main className="music-room-main pt-24 pb-32 px-4 md:px-8 xl:ml-80 max-w-7xl mx-auto">
        <section className="mb-10">
          <div className="bg-surface-container-low rounded-xl p-8 flex flex-col items-center justify-center text-center relative overflow-hidden">
            <div className="absolute inset-0 opacity-20 bg-gradient-to-r from-primary via-secondary to-tertiary blur-3xl -z-10 animate-pulse"></div>
            <div className="flex flex-col items-center gap-2">
              <span className="text-on-surface-variant uppercase tracking-[0.2em] text-xs font-bold">Current Vibe</span>
              <h1 className="font-headline font-extrabold text-5xl md:text-7xl text-white drop-shadow-lg">MOSTLY {moodLabel}</h1>
              <div className="flex gap-1 mt-4">
                {[0, 1, 2, 3, 4].map((index) => {
                  const threshold = (index + 1) * 20;
                  const active = energy >= threshold;
                  const colorClass =
                    index < 3
                      ? "bg-primary glow-primary"
                      : index === 3
                        ? "bg-secondary glow-secondary"
                        : "bg-surface-container-highest";
                  return <div key={index} className={`h-2 w-12 rounded-full ${active ? colorClass : "bg-surface-container-highest"}`}></div>;
                })}
              </div>
            </div>
          </div>
        </section>

        {localError && (
          <div className="mb-6 glass-card p-4 rounded-lg border border-error/50 bg-error/10">
            <p className="text-error text-sm">{localError}</p>
          </div>
        )}

        {spotifyReconnectNotice && (
          <div className="mb-6 glass-card p-4 rounded-lg border border-secondary/40 bg-secondary/10">
            <p className="text-sm text-white mb-3">{spotifyReconnectNotice}</p>
            {isHost ? (
              <button
                type="button"
                onClick={handleReconnectSpotify}
                className="px-5 py-2 rounded-full bg-gradient-to-r from-secondary to-secondary-dim text-on-secondary text-xs font-bold uppercase tracking-widest hover:scale-105 transition-all"
              >
                Reconnect Spotify
              </button>
            ) : (
              <p className="text-xs text-on-surface-variant">Only the host can reconnect Spotify for exact search results.</p>
            )}
          </div>
        )}

        <div className="music-room-main-grid grid grid-cols-1 lg:grid-cols-12 gap-8">
          <section className="lg:col-span-3 order-3 lg:order-1">
            <h3 className="text-on-surface font-headline font-bold text-xl mb-6 px-2">Friends in the Room</h3>
            <div className="flex flex-col gap-4">
              {participantRows.length === 0 && (
                <div className="bg-surface-container rounded-lg p-4 text-on-surface-variant text-sm">No participants yet.</div>
              )}
              {participantRows.map((participant) => {
                const meta = MOOD_META[participant.mood] || MOOD_META.chill;
                return (
                  <div key={participant.name} className="bg-surface-container rounded-lg p-4 flex items-center gap-4 hover:bg-surface-container-highest transition-colors cursor-pointer group">
                    <div className="relative">
                      <img alt={participant.name} className="w-10 h-10 rounded-full" src={participant.avatar} />
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-secondary rounded-full border-2 border-surface"></div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-white group-hover:text-primary transition-colors truncate">
                        {participant.name}
                        {participant.isHost ? " (Host)" : ""}
                      </div>
                      <div className={`text-[10px] flex items-center gap-1 ${meta.color}`}>
                        <span className="material-symbols-outlined text-[12px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                          {meta.icon}
                        </span>
                        <span className="capitalize">{participant.mood}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-6 order-1 lg:order-2">
            <div className="bg-surface-container-highest rounded-xl p-8 glow-primary relative overflow-hidden flex flex-col items-center">
              <div key={`cover-${displayTrack?.id || "none"}`} className="w-full aspect-square max-w-[320px] rounded-lg shadow-2xl mb-8 overflow-hidden relative group track-swap-fade">
                <img alt={displayTrack?.name || "Now playing"} className="w-full h-full object-cover" src={getTrackImage(displayTrack)} onError={handleTrackImageError} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                {showTrackTransition && (
                  <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3">
                    <div className="w-10 h-10 border-2 border-secondary border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs tracking-[0.15em] uppercase text-white font-bold text-center px-4">{trackTransitionText}</span>
                  </div>
                )}
              </div>

              <div key={`meta-${displayTrack?.id || "none"}`} className="text-center mb-8 w-full track-swap-fade">
                <h2 className="font-headline font-extrabold text-3xl text-white mb-2 truncate">{displayTrack?.name || "Waiting for the next track"}</h2>
                <p className="text-primary font-medium tracking-wide truncate">
                  {displayTrack?.artists?.map((a) => a.name).join(", ") || displayTrack?.artist || "Room queue powered by Spotify"}
                </p>
              </div>

              <div className="music-room-controls flex gap-6 w-full max-w-sm">
                <button
                  onClick={() => displayTrack?.id && handleVote(displayTrack.id, "upvote")}
                  disabled={!displayTrack?.id}
                  className="flex-1 aspect-square md:aspect-auto md:h-20 bg-surface-container-low hover:bg-secondary/20 rounded-xl flex flex-col items-center justify-center transition-all group border border-outline-variant/10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-4xl mb-1 text-on-surface-variant group-hover:text-secondary transition-colors" style={{ fontVariationSettings: "'FILL' 1" }}>
                    thumb_up
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant group-hover:text-white">Dope (+ priority)</span>
                </button>
                <button
                  onClick={() => displayTrack?.id && handleVote(displayTrack.id, "downvote")}
                  disabled={!displayTrack?.id}
                  className="flex-1 aspect-square md:aspect-auto md:h-20 bg-surface-container-low hover:bg-error/20 rounded-xl flex flex-col items-center justify-center transition-all group border border-outline-variant/10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-4xl mb-1 text-on-surface-variant group-hover:text-error transition-colors" style={{ fontVariationSettings: "'FILL' 1" }}>
                    thumb_down
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant group-hover:text-white">Drop (skip vote)</span>
                </button>
              </div>

              <div className="w-full mt-10 px-4">
                <div className="h-1.5 w-full bg-surface-container-low rounded-full overflow-hidden">
                  <div className="h-full bg-primary shadow-[0_0_10px_rgba(223,142,255,1)]" style={{ width: `${progressPercent}%` }}></div>
                </div>
                <div className="flex justify-between mt-2">
                  <span className="text-[10px] text-on-surface-variant font-bold">{formatTime(progress)}</span>
                  <span className="text-[10px] text-on-surface-variant font-bold">{formatTime(duration)}</span>
                </div>
              </div>

              <div className="w-full mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={handlePlayPause}
                  disabled={!isHost || playbackActionLoading}
                  className="rounded-full py-3 px-4 bg-surface-container-low text-on-surface border border-outline-variant/20 hover:bg-surface-container-highest disabled:opacity-50"
                >
                  {playbackActionLoading ? "Working..." : (isPlaying ? "Pause" : "Play")}
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={!isHost || playbackActionLoading}
                  className="rounded-full py-3 px-4 bg-surface-container-low text-on-surface border border-outline-variant/20 hover:bg-surface-container-highest disabled:opacity-50"
                >
                  Next
                </button>
                <label className="rounded-full py-3 px-4 bg-surface-container-low text-on-surface border border-outline-variant/20 flex items-center gap-3">
                  <span className="material-symbols-outlined text-base">volume_up</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={volume}
                    onChange={(event) => handleVolumeChange(event.target.value)}
                    disabled={!isHost}
                    className="w-full"
                  />
                </label>
              </div>

              {!isHost && (
                <p className="text-xs text-on-surface-variant mt-4">Only the host can control playback and volume.</p>
              )}

              {isHost && playbackActionLoading && (
                <p className="text-xs text-secondary mt-4 uppercase tracking-widest">Syncing playback...</p>
              )}
            </div>
          </section>

          <section className="lg:col-span-3 order-2 lg:order-3">
            <div className="flex justify-between items-center mb-6 px-2">
              <h3 className="text-on-surface font-headline font-bold text-xl">Up Next</h3>
              <span className="text-secondary text-xs font-bold uppercase tracking-widest">Live Voting</span>
            </div>
            <div className="flex flex-col gap-4">
              {displayQueue.length === 0 && (
                <div className="bg-surface-container rounded-lg p-4 text-on-surface-variant text-sm">Queue is empty. Use Add to Queue.</div>
              )}
              {displayQueue.slice(0, 8).map((track) => {
                const upVoted = userVotes[track.id] === "upvote";
                return (
                  <div key={track.id} className="bg-surface-container rounded-lg p-3 flex items-center gap-3 relative group">
                    <div className="w-12 h-12 rounded bg-surface-container-highest overflow-hidden shrink-0">
                      <img alt={track.name} className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all" src={getTrackImage(track)} onError={handleTrackImageError} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-white truncate">{track.name}</div>
                      <div className="text-[10px] text-on-surface-variant truncate">{track.artist || track.artists?.map((a) => a.name).join(", ")}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleVote(track.id, "upvote")}
                      className="flex flex-col items-center justify-center bg-surface-container-low rounded-md px-2 py-1 min-w-[36px]"
                    >
                      <span className={`material-symbols-outlined text-lg ${upVoted ? "text-secondary" : "text-primary"}`} style={{ fontVariationSettings: "'FILL' 1" }}>
                        expand_less
                      </span>
                      <span className="text-[10px] font-bold text-white">{Number(track.voteScore) || 0}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveQueuedTrack(track.id)}
                      disabled={Boolean(removingTrackIds[track.id])}
                      className="flex items-center justify-center bg-surface-container-low rounded-md px-2 py-1 min-w-[36px] text-on-surface-variant hover:text-error disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Remove from queue"
                    >
                      <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>
                        delete
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setShowAddTrackModal(true)}
              className={`w-full mt-6 py-4 rounded-full text-xs font-bold uppercase tracking-[0.2em] transition-all border hover:scale-[1.02] ${moodAddButtonStyle}`}
            >
              Add to Queue
            </button>
            {searchAddCooldown > 0 && (
              <p className="text-[11px] text-on-surface-variant text-center mt-2">
                Search cooldown: {searchAddCooldown}s
              </p>
            )}
          </section>
        </div>
      </main>

      <div className="music-room-fab fixed right-6 bottom-32 md:bottom-12 z-40">
        <button
          type="button"
          onClick={() => setShowAddTrackModal(true)}
          className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-on-primary-container shadow-2xl hover:scale-110 active:scale-95 transition-all glow-primary relative"
        >
          <span className="material-symbols-outlined text-3xl">add</span>
          {searchAddCooldown > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-secondary text-on-secondary text-[10px] font-black flex items-center justify-center border border-secondary-dim">
              {searchAddCooldown}
            </span>
          )}
        </button>
      </div>

      <BottomNavBar activeTab="player" />

      <QRCodeModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        roomCode={room?.code || "ROOM"}
        roomUrl={`${publicOrigin}/join?code=${room?.code || "ROOM"}`}
      />

      {showAddTrackModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-6" onClick={() => setShowAddTrackModal(false)}>
          <div className="glass-card p-8 rounded-xl max-w-md w-full border border-secondary/20" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-headline text-2xl font-bold">Add Track</h3>
              <button onClick={() => setShowAddTrackModal(false)} className="text-on-surface-variant hover:text-on-surface">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setAddTrackMode("mood")}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all ${
                  addTrackMode === "mood"
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container hover:bg-surface-container-high"
                }`}
              >
                By Mood
              </button>
              <button
                onClick={() => setAddTrackMode("search")}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all ${
                  addTrackMode === "search"
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container hover:bg-surface-container-high"
                }`}
              >
                {searchAddCooldown > 0 ? `Search (${searchAddCooldown}s)` : "Search"}
              </button>
              <button
                onClick={() => setAddTrackMode("link")}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all ${
                  addTrackMode === "link"
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container hover:bg-surface-container-high"
                }`}
              >
                Link
              </button>
            </div>

            {spotifyReconnectNotice && (
              <div className="mb-4 rounded-lg border border-secondary/40 bg-secondary/10 p-3">
                <p className="text-xs text-white mb-2">{spotifyReconnectNotice}</p>
                {isHost ? (
                  <button
                    type="button"
                    onClick={handleReconnectSpotify}
                    className="px-4 py-2 rounded-full bg-gradient-to-r from-secondary to-secondary-dim text-on-secondary text-[10px] font-bold uppercase tracking-widest"
                  >
                    Reconnect Spotify
                  </button>
                ) : (
                  <p className="text-[11px] text-on-surface-variant">Ask the host to reconnect Spotify.</p>
                )}
              </div>
            )}

            {addTrackMode === "mood" ? (
              <div className="mb-6">
                <p className="text-on-surface-variant text-sm mb-4">Choose mood-add mode:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMoodAddVariant("single")}
                    className={`rounded-lg px-4 py-3 text-sm font-bold border transition-all ${
                      moodAddVariant === "single"
                        ? "bg-primary text-on-primary border-primary"
                        : "bg-surface-container border-outline-variant/20 hover:bg-surface-container-highest"
                    }`}
                  >
                    Add 1 Mood Song
                  </button>
                  <button
                    type="button"
                    onClick={() => setMoodAddVariant("tri")}
                    className={`rounded-lg px-4 py-3 text-sm font-bold border transition-all ${
                      moodAddVariant === "tri"
                        ? "bg-secondary text-on-secondary border-secondary"
                        : "bg-surface-container border-outline-variant/20 hover:bg-surface-container-highest"
                    }`}
                  >
                    Add 3 (EN + HI + KN)
                  </button>
                </div>
              </div>
            ) : (
              <input
                type="text"
                value={addTrackInput}
                onChange={(event) => setAddTrackInput(event.target.value)}
                placeholder={addTrackMode === "search" ? "Search for a track..." : "Paste Spotify URL..."}
                className="w-full bg-surface-container-highest border-0 border-b-2 border-transparent focus:border-secondary focus:ring-0 py-3 px-4 rounded-lg mb-6"
              />
            )}

            <button
              onClick={handleAddTrack}
              disabled={
                addTrackLoading
                || (addTrackMode !== "mood" && !addTrackInput.trim())
                || (addTrackMode === "search" && searchAddCooldown > 0)
              }
              className={`w-full font-headline font-bold py-4 rounded-full hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed border ${moodAddButtonStyle}`}
            >
              {addTrackLoading
                ? "Adding..."
                : addTrackMode === "search" && searchAddCooldown > 0
                  ? `Cooldown (${searchAddCooldown}s)`
                : addTrackMode === "mood"
                  ? (moodAddVariant === "tri" ? "Add 3-Language Pack" : "Add Single Mood Song")
                  : "Add to Queue"}
            </button>

            {addTrackMode === "search" && searchAddCooldown > 0 && (
              <p className="text-[11px] text-on-surface-variant text-center mt-2">
                Search cooldown active to avoid Spotify rate limits.
              </p>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
