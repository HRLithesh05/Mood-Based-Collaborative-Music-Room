import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { BottomNavBar, TopAppBar } from "../components/shared";
import { classifyMood, createGuestSession, joinRoom, submitMood } from "../lib/api";
import { isAuthenticated, readAuthUser } from "../lib/auth";
import { MOOD_META, MOOD_OPTIONS, normalizeMoodValue } from "../lib/moods";
import {
  clearPendingJoin,
  readPendingJoin,
  readSession,
  saveSession,
} from "../lib/session";

function getDetectedMoodValue(response) {
  return normalizeMoodValue(response?.mood?.mood || response?.mood || "");
}

export default function MoodSelectionPage() {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const isPreJoin = String(searchParams.get("mode") || "").toLowerCase() === "prejoin";
  const session = readSession();
  const [pendingJoin, setPendingJoin] = useState(() => readPendingJoin());

  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [joining, setJoining] = useState(false);
  const [selectedQuickMood, setSelectedQuickMood] = useState("");

  const quickMoods = useMemo(() => MOOD_OPTIONS, []);

  const activeMood = normalizeMoodValue(result || selectedQuickMood);
  const userName = isPreJoin
    ? String(pendingJoin?.userName || "").trim()
    : String(session?.userName || "").trim();

  useEffect(() => {
    if (isPreJoin) {
      if (!pendingJoin?.roomCode || !pendingJoin?.userName) {
        setError("Missing pending room details. Please re-enter room code and name.");
      }
      return;
    }

    const targetRoomId = String(roomId || session?.roomId || "").trim();
    const hasRoomContext = Boolean(targetRoomId);
    if (!isAuthenticated() && !hasRoomContext) {
      navigate("/join-create", { replace: true });
    }
  }, [isPreJoin, navigate, pendingJoin, roomId, session?.roomId]);

  const ensurePreJoinAuth = async () => {
    const targetName = String(pendingJoin?.userName || "Listener").trim() || "Listener";
    const current = readAuthUser();

    if (isAuthenticated() && current && !current.isGuest) {
      return current;
    }

    if (
      isAuthenticated()
      && current?.isGuest
      && String(current.displayName || "").trim() === targetName
    ) {
      return current;
    }

    const response = await createGuestSession(targetName);
    return response?.user || readAuthUser();
  };

  const handleDetect = async () => {
    if (!text.trim()) {
      setError("Please enter text so AI can classify your mood");
      return;
    }

    setLoading(true);
    setError("");

    try {
      if (isPreJoin) {
        await ensurePreJoinAuth();
        const response = await classifyMood({
          text: text.trim(),
        });
        const detectedMood = getDetectedMoodValue(response);
        if (!detectedMood) {
          throw new Error("Mood not recognized. Try explicit mood selection.");
        }

        setResult(detectedMood);
        setSelectedQuickMood("");
        return;
      }

      if (!roomId || !userName) {
        setError("Missing room or user session. Please rejoin/create room.");
        return;
      }

      const response = await submitMood(roomId, {
        userName,
        text: text.trim(),
      });
      setResult(getDetectedMoodValue(response));
      setSelectedQuickMood("");
    } catch (err) {
      setError(
        err?.response?.data?.message
          || err?.message
          || "Mood detection failed",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleQuickMood = async (mood) => {
    const normalizedMood = normalizeMoodValue(mood);
    if (!normalizedMood) {
      return;
    }

    setError("");

    if (isPreJoin) {
      setSelectedQuickMood(normalizedMood);
      setResult(normalizedMood);
      return;
    }

    if (!roomId || !userName) {
      setError("Missing room or user session. Please rejoin/create room.");
      return;
    }

    setLoading(true);
    setSelectedQuickMood(normalizedMood);

    try {
      const response = await submitMood(roomId, {
        userName,
        mood: normalizedMood,
      });
      setResult(getDetectedMoodValue(response));
      setText("");
    } catch (err) {
      setError(err?.response?.data?.message || "Mood update failed");
      setSelectedQuickMood("");
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = async () => {
    setError("");

    if (!isPreJoin) {
      const targetRoomId = roomId || session?.roomId;
      if (!targetRoomId) {
        setError("Room session missing. Please create or join a room again.");
        return;
      }

      navigate(`/room/${targetRoomId}`);
      return;
    }

    const roomCode = String(pendingJoin?.roomCode || "").trim();
    const pendingUserName = String(pendingJoin?.userName || "").trim();
    const finalMood = normalizeMoodValue(result || selectedQuickMood);

    if (!roomCode || roomCode.length !== 6 || !pendingUserName) {
      setError("Missing pending room details. Please go back and enter join details.");
      return;
    }

    if (!finalMood) {
      setError("Please detect or select a mood before joining.");
      return;
    }

    setJoining(true);

    try {
      await ensurePreJoinAuth();

      const joined = await joinRoom({
        code: roomCode,
        userName: pendingUserName,
      });

      saveSession({
        roomId: joined.room.id,
        userName: pendingUserName,
        roomCode: joined.room.code,
      });

      await submitMood(joined.room.id, {
        userName: pendingUserName,
        mood: finalMood,
        ...(text.trim().length >= 2 ? { text: text.trim() } : {}),
      });

      clearPendingJoin();
      setPendingJoin(null);
      navigate(`/room/${joined.room.id}`);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not join room after mood selection");
    } finally {
      setJoining(false);
    }
  };

  const moodView = activeMood ? MOOD_META[activeMood] || MOOD_META.chill : null;

  return (
    <div className="app-shell mood-selection-page bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
      <TopAppBar
        navItems={[
          { label: "Home", to: "/" },
          { label: "My Rooms", to: "/my-rooms" },
          { label: "Explore", to: "/join-create" },
        ]}
        onQRClick={() => navigate("/join-create")}
        onProfileClick={() => navigate("/login")}
      />

      <main className="mood-selection-main pt-24 pb-32 min-h-screen px-6 max-w-5xl mx-auto relative overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] pointer-events-none -z-10">
          <div className="w-full h-full bg-secondary/15 blur-[100px] rounded-full"></div>
        </div>

        <section className="flex flex-col items-center text-center mt-12 mb-16 mood-step-card">
          <h1 className="font-headline text-5xl md:text-7xl font-extrabold tracking-tight mb-4 text-white leading-[1.1]">
            {isPreJoin ? "Pick Your Mood Before Joining" : "How are you feeling right now?"}
          </h1>
          <p className="text-on-surface-variant text-lg max-w-2xl mb-12">
            {isPreJoin
              ? `Joining as ${userName || "You"} with code ${pendingJoin?.roomCode || "------"}. Choose a mood explicitly or let Gemini classify your text first.`
              : "Type your thoughts or let our AI analyze your vibe to curate the perfect digital ecosystem for your room."}
          </p>

          <div className="w-full max-w-2xl bg-surface-container-low rounded-xl p-6 md:p-8 transition-all duration-500 border border-outline-variant/10 focus-within:shadow-[0_0_30px_rgba(0,244,254,0.1)]">
            <div className="relative group">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full bg-transparent border-none focus:ring-0 text-2xl md:text-3xl font-medium placeholder:text-surface-container-highest resize-none h-32 md:h-40 text-on-surface"
                placeholder="just got out of a 3 hour exam and i'm cooked"
              />
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-secondary to-transparent opacity-30 group-focus-within:opacity-100 transition-opacity"></div>
            </div>

            <div className="flex flex-col md:flex-row items-center justify-between mt-8 gap-4">
              <div className="flex items-center gap-2 text-on-surface-variant font-label text-sm">
                <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>
                  auto_awesome
                </span>
                Gemini mood classification
              </div>
              <button
                onClick={handleDetect}
                disabled={loading || joining || !text.trim()}
                className="w-full md:w-auto px-10 py-4 bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-bold rounded-full hover:scale-105 active:scale-95 transition-all duration-200 shadow-[0_0_20px_rgba(223,142,255,0.3)] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? "Detecting..." : "Detect My Vibe"}
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-6 glass-card p-4 rounded-lg border border-error/50 bg-error/10 max-w-2xl">
              <p className="text-error text-sm">{error}</p>
            </div>
          )}
        </section>

        {moodView && activeMood && (
          <section className="mb-16 flex flex-col items-center mood-step-card">
            <div className="relative group">
              <div className="absolute inset-0 bg-secondary/20 blur-[100px] rounded-full scale-150 animate-pulse"></div>

              <div className="relative bg-surface-container-highest/60 backdrop-blur-3xl p-10 rounded-xl flex flex-col items-center border border-secondary/20 shadow-2xl">
                <span className="text-7xl mb-4">{moodView.emoji}</span>
                <h2 className="font-headline text-4xl font-black text-white tracking-tight uppercase">
                  {activeMood}
                </h2>
                <p className="text-secondary font-label tracking-widest mt-2 uppercase text-xs">
                  Vibe Ready
                </p>
                <div className="mt-8 flex gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-secondary"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-secondary/40"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-secondary/10"></div>
                </div>
              </div>
            </div>

            <button
              onClick={handleContinue}
              disabled={joining || loading}
              className="mt-8 px-12 py-4 bg-gradient-to-r from-secondary to-secondary-dim text-on-secondary font-headline font-black rounded-full hover:scale-105 active:scale-95 transition-all shadow-xl shadow-secondary/20 uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {joining
                ? "Joining..."
                : isPreJoin
                  ? "Join Room With This Mood"
                  : "Continue to Room"}
            </button>
          </section>
        )}

        <section className="max-w-5xl mx-auto mb-16 mood-step-card">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-headline text-xl font-bold text-white">Quick Select</h3>
            <span className="h-px flex-1 mx-6 bg-outline-variant/20"></span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {quickMoods.map((mood) => {
              const selected = activeMood === mood.value;

              return (
                <button
                  key={mood.value}
                  onClick={() => handleQuickMood(mood.value)}
                  className={`mood-tile group flex flex-col items-center justify-center p-6 rounded-xl transition-all duration-300 border ${
                    selected
                      ? "bg-surface-container-highest border-secondary/40 shadow-[0_0_30px_rgba(0,244,254,0.1)] relative overflow-hidden"
                      : "bg-surface-container border-transparent hover:bg-surface-container-highest"
                  }`}
                  disabled={loading || joining}
                >
                  {selected && <div className="absolute inset-0 bg-secondary/5"></div>}
                  <span
                    className={`text-4xl mb-3 relative z-10 transition-transform duration-300 ${
                      selected ? "" : "group-hover:scale-125"
                    }`}
                  >
                    {mood.emoji}
                  </span>
                  <span
                    className={`font-label text-xs tracking-widest uppercase relative z-10 ${
                      selected
                        ? "text-secondary font-bold"
                        : `text-on-surface-variant ${mood.hoverClass}`
                    }`}
                  >
                    {mood.label}
                  </span>
                  <span className="text-[11px] text-on-surface-variant mt-2 text-center leading-snug">
                    {mood.description}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      <BottomNavBar activeTab="vibe" />
    </div>
  );
}
