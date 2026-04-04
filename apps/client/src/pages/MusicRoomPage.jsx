import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BottomNavBar, QRCodeModal, TopAppBar } from "../components/shared";
import { useRoomState } from "../hooks";
import {
  addTrackToRoomQueue,
  addTrackToRoomQueueByLink,
  addTrackToRoomQueueByQuery,
  leaveRoom,
  pauseRoom,
  playNextRoomTrack,
  playRoom,
  registerHostDevice,
  setRoomVolume,
  voteRoomTrack,
} from "../lib/api";
import { resolvePublicAppOrigin } from "../lib/runtime";
import { clearSession, readSession } from "../lib/session";
import { readAuthUser } from "../lib/auth";

const avatarPool = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuABe19ZUfnj5s3Thb9rs-zANHcYIoLINynyolejcvQ-YTJ9S4MCeX1OWjOk-f0I8OYxmm5XbZ3bk1LESDl9JleWG5gQ9YGoim3f2PmYMrPPcujwYDn4oKmNXAxAtOaMtEWYmGuud4zqfYHTrGUdeDbJVo4KKdC30dlJByEXyFeaCH_mpKSNKeqU1ihBJ_PGci7XcsGoEIuuWLMa-QyGY82hArfMUbScKo_-TE4sDpLFfXOnxQg8AWFrzcSx14C1KgF0XyjCL_lpYFU",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDrHgzW9Dcj9YoRRrjWbAq2oHaAsRfkh_XM-utU_W6ap7Al-u5DbwIMcLWplUsVUWLryYfiYmoMemGnmBODAAJ-IFtVXIe0-G1jLlwOAK4hr1eR2AUrifpfOYfaLMI9TWnB1QjHVcdD0QXNTvEZtYngi73gWH42G736SSS_IY9-dtsG3AjLWIQgAI62N-tJy8GWzx4rlRUGrOZ-eVkEWzIEkg2F0jaAegSpgRyHAHmvw-UFhQRMm5DOmQo6Q5eOzK5yMKO_Nd0bgBE",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuACDZUGTYEt3wH4Ccs2ajlB6ZOTTNq5kfTQwmd8959YgLvHsF9nE0_qop6YxiuvFBl1Zde56yLyTGLH8QPFYD_2N8Po9e0--ZQP5a5tgURxAqvp-zPQBBY1aZPN7ksyLYVaeQXrdZfzZbttSZ88k9lx4ALCfaf_vTEo0T8YoAUJ-UM_97w_vDKAnegHjlxs3ho-Kd5FeSp251puMdpsopC7NR3WiipIS5-wTsTa-jfrFDw-6HGidaZwOy5__XriBn6ul3uwGxKO9vE",
];

const moodMeta = {
  happy: { emoji: "😊", color: "text-primary", icon: "sentiment_satisfied" },
  chill: { emoji: "😌", color: "text-secondary", icon: "auto_awesome" },
  sad: { emoji: "🌊", color: "text-tertiary", icon: "favorite" },
  hype: { emoji: "🔥", color: "text-error", icon: "bolt" },
  focused: { emoji: "🧠", color: "text-white", icon: "psychology" },
};

function formatTime(ms) {
  const safeMs = Math.max(0, Number(ms) || 0);
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function getTrackImage(track) {
  return (
    track?.albumArt ||
    track?.albumImage ||
    track?.album?.images?.[0]?.url ||
    "https://via.placeholder.com/600x600?text=Mood+Room"
  );
}

function normalizeMoodValue(value) {
  if (typeof value === "string") {
    return value.trim().toLowerCase();
  }

  if (value && typeof value === "object") {
    const candidate = value.mood || value.value || value.label || "";
    return String(candidate).trim().toLowerCase();
  }

  return "";
}

export default function MusicRoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const session = readSession();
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
  const [addTrackInput, setAddTrackInput] = useState("");
  const [addTrackLoading, setAddTrackLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [userVotes, setUserVotes] = useState({});

  const deviceIdRef = useRef(null);
  const volumeTimeoutRef = useRef(null);
  const progressTickerRef = useRef(null);
  const optimisticTrackTimeoutRef = useRef(null);
  const autoSeedRoomRef = useRef("");

  const displayTrack = optimisticTrack || roomCurrentTrack || room?.playback?.currentTrack || queue?.[0] || null;
  const displayQueue = useMemo(() => {
    const activeTrackId = String(displayTrack?.id || "");
    return (queue || []).filter((track) => String(track?.id || "") !== activeTrackId);
  }, [queue, displayTrack]);

  const participantRows = useMemo(() => {
    const names = Array.isArray(participants) ? participants : [];
    return names.map((name, index) => {
      const mood = normalizeMoodValue(room?.moodsByUser?.[name]?.mood) || "chill";
      return {
        name,
        mood,
        avatar: avatarPool[index % avatarPool.length],
        isHost: name === room?.hostUser,
      };
    });
  }, [participants, room]);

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
    };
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
        await addTrackToRoomQueue(roomId, "mood", 6);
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

  const handlePlayPause = async () => {
    if (!isHost || !roomId) {
      return;
    }

    try {
      if (isPlaying) {
        await pauseRoom(roomId);
        setIsPlaying(false);
        return;
      }

      const trackId = displayTrack?.id || displayQueue[0]?.id;
      if (!trackId) {
        setLocalError("No playable track available.");
        return;
      }

      await playRoom(roomId, trackId, deviceIdRef.current || undefined);
      setIsPlaying(true);
      setLocalError("");
    } catch (err) {
      setLocalError(err?.response?.data?.message || "Playback control failed");
    }
  };

  const handleSkip = async () => {
    if (!isHost || !roomId) {
      return;
    }

    const optimisticNextTrack = displayQueue[0] || null;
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
      await voteRoomTrack(roomId, { trackId, vote });
      setUserVotes((prev) => ({ ...prev, [trackId]: voteType }));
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
      if (addTrackMode === "mood") {
        await addTrackToRoomQueue(roomId, "mood", 5);
      } else if (addTrackMode === "search") {
        await addTrackToRoomQueueByQuery(roomId, addTrackInput.trim());
      } else {
        await addTrackToRoomQueueByLink(roomId, addTrackInput.trim());
      }

      setAddTrackInput("");
      setShowAddTrackModal(false);
    } catch (err) {
      setLocalError(err?.response?.data?.message || "Failed to add track");
    } finally {
      setAddTrackLoading(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (!roomId) {
      navigate("/join-create");
      return;
    }

    try {
      const fallbackName = readAuthUser()?.displayName || "guest";
      await leaveRoom(roomId, { userName: session?.userName || fallbackName });
    } catch {
      // User should still be able to leave locally.
    } finally {
      clearSession();
      navigate("/join-create");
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
            onClick={() => navigate("/join-create")}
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
  const moodLabel = dominantMood.toUpperCase();
  const energy = Number(room?.vibe?.energy) || 50;
  const progressPercent = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div className="app-shell music-room-page font-body text-on-surface selection:bg-primary selection:text-on-primary min-h-screen" style={{ background: "radial-gradient(circle at 50% 0%, rgba(223, 142, 255, 0.08) 0%, rgba(14, 14, 15, 1) 70%)" }}>
      <TopAppBar
        navItems={[
          { label: "Home", to: "/" },
          { label: "My Rooms", to: "/join-create" },
          { label: "Mood Settings", to: "/join-create" },
        ]}
        onQRClick={() => setShowQRModal(true)}
        onProfileClick={() => navigate("/login")}
      />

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
            <button type="button" className="flex items-center gap-4 px-6 py-4 text-[#adaaab] hover:text-white hover:bg-[#262627]/50 rounded-full transition-all ease-in-out duration-300 text-left" onClick={() => setShowQRModal(true)}>
              <span className="material-symbols-outlined">qr_code_2</span>
              <span>Share QR</span>
            </button>
            <button type="button" className="flex items-center gap-4 px-6 py-4 text-[#adaaab] hover:text-white hover:bg-[#262627]/50 rounded-full transition-all ease-in-out duration-300 text-left" onClick={handleLeaveRoom}>
              <span className="material-symbols-outlined">logout</span>
              <span>Leave Room</span>
            </button>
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

        <div className="music-room-main-grid grid grid-cols-1 lg:grid-cols-12 gap-8">
          <section className="lg:col-span-3 order-3 lg:order-1">
            <h3 className="text-on-surface font-headline font-bold text-xl mb-6 px-2">Friends in the Room</h3>
            <div className="flex flex-col gap-4">
              {participantRows.length === 0 && (
                <div className="bg-surface-container rounded-lg p-4 text-on-surface-variant text-sm">No participants yet.</div>
              )}
              {participantRows.map((participant) => {
                const meta = moodMeta[participant.mood] || moodMeta.chill;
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
                <img alt={displayTrack?.name || "Now playing"} className="w-full h-full object-cover" src={getTrackImage(displayTrack)} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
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
                  <span className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant group-hover:text-white">Dope</span>
                </button>
                <button
                  onClick={() => displayTrack?.id && handleVote(displayTrack.id, "downvote")}
                  disabled={!displayTrack?.id}
                  className="flex-1 aspect-square md:aspect-auto md:h-20 bg-surface-container-low hover:bg-error/20 rounded-xl flex flex-col items-center justify-center transition-all group border border-outline-variant/10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-4xl mb-1 text-on-surface-variant group-hover:text-error transition-colors" style={{ fontVariationSettings: "'FILL' 1" }}>
                    thumb_down
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant group-hover:text-white">Drop</span>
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
                  disabled={!isHost}
                  className="rounded-full py-3 px-4 bg-surface-container-low text-on-surface border border-outline-variant/20 hover:bg-surface-container-highest disabled:opacity-50"
                >
                  {isPlaying ? "Pause" : "Play"}
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={!isHost}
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
                      <img alt={track.name} className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all" src={getTrackImage(track)} />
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
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setShowAddTrackModal(true)}
              className="w-full mt-6 py-4 rounded-full bg-surface-container-highest text-on-surface-variant text-xs font-bold uppercase tracking-[0.2em] hover:text-white transition-colors border border-outline-variant/10"
            >
              Add to Queue
            </button>
          </section>
        </div>
      </main>

      <button
        type="button"
        onClick={() => setShowAddTrackModal(true)}
        className="music-room-fab fixed right-6 bottom-32 md:bottom-12 z-40 w-16 h-16 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-on-primary-container shadow-2xl hover:scale-110 active:scale-95 transition-all glow-primary"
      >
        <span className="material-symbols-outlined text-3xl">add</span>
      </button>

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
                Search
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

            {addTrackMode === "mood" ? (
              <p className="text-on-surface-variant text-sm mb-6">AI will add tracks based on the current room mood and votes.</p>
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
              disabled={addTrackLoading || (addTrackMode !== "mood" && !addTrackInput.trim())}
              className="w-full bg-gradient-to-r from-secondary to-secondary-dim text-on-secondary font-headline font-bold py-4 rounded-full hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {addTrackLoading ? "Adding..." : "Add to Queue"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
