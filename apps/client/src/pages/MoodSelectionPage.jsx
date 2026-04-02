import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { TopAppBar, BottomNavBar } from "../components/shared";
import { submitMood } from "../lib/api";
import { isAuthenticated } from "../lib/auth";
import { readSession } from "../lib/session";

const moodToEmoji = {
  happy: "😊",
  chill: "😌",
  sad: "🌊",
  hype: "🔥",
  focused: "🧠",
};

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

export default function MoodSelectionPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const session = readSession();

  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedQuickMood, setSelectedQuickMood] = useState(null);

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  const quickMoods = [
    { label: "Happy", value: "happy", emoji: "😊", hoverClass: "group-hover:text-primary" },
    { label: "Chill", value: "chill", emoji: "😌", hoverClass: "group-hover:text-secondary" },
    { label: "Sad", value: "sad", emoji: "🌊", hoverClass: "group-hover:text-tertiary" },
    { label: "Hype", value: "hype", emoji: "🔥", hoverClass: "group-hover:text-error" },
    { label: "Focused", value: "focused", emoji: "🧠", hoverClass: "group-hover:text-white" },
  ];

  const handleDetect = async () => {
    if (!session?.userName) {
      setError("Missing session user. Please rejoin/create room.");
      return;
    }

    if (!text.trim()) {
      setError("Please enter some text to detect your mood");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await submitMood(roomId, {
        userName: session.userName,
        text: text.trim(),
      });
      setResult(normalizeMoodValue(response.mood));
      setSelectedQuickMood(null);
    } catch (err) {
      setError(err?.response?.data?.message || "Mood detection failed");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickMood = async (mood) => {
    if (!session?.userName) {
      setError("Missing session user. Please rejoin/create room.");
      return;
    }

    setLoading(true);
    setError("");
    setSelectedQuickMood(mood);

    try {
      const response = await submitMood(roomId, {
        userName: session.userName,
        mood,
      });
      setResult(normalizeMoodValue(response.mood));
      setText("");
    } catch (err) {
      setError(err?.response?.data?.message || "Mood update failed");
      setSelectedQuickMood(null);
    } finally {
      setLoading(false);
    }
  };

  const handleEnterMusicRoom = () => {
    const targetRoomId = roomId || session?.roomId;
    if (!targetRoomId) {
      setError("Room session missing. Please create or join a room again.");
      return;
    }
    navigate(`/room/${targetRoomId}`);
  };

  const displayMood = normalizeMoodValue(result || selectedQuickMood) || "chill";

  return (
    <div className="app-shell mood-selection-page bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
      <TopAppBar
        navItems={[
          { label: "Home", to: "/" },
          { label: "My Rooms", to: "/join-create" },
          { label: "Mood Settings", to: "/join-create" },
        ]}
        onQRClick={() => navigate("/join-create")}
        onProfileClick={() => navigate("/login")}
      />

      <main className="mood-selection-main pt-24 pb-32 min-h-screen px-6 max-w-5xl mx-auto relative overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] pointer-events-none -z-10">
          <div className="w-full h-full bg-secondary/15 blur-[100px] rounded-full"></div>
        </div>

        <section className="flex flex-col items-center text-center mt-12 mb-20">
          <h1 className="font-headline text-5xl md:text-7xl font-extrabold tracking-tight mb-4 text-white leading-[1.1]">
            How are you <span className="text-secondary italic">feeling</span> right now?
          </h1>
          <p className="text-on-surface-variant text-lg max-w-xl mb-12">
            Type your thoughts or let our AI analyze your vibe to curate the perfect digital ecosystem for your room.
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
                AI Listening...
              </div>
              <button
                onClick={handleDetect}
                disabled={loading || !text.trim()}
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

        {displayMood && (
          <section className="mb-24 flex flex-col items-center">
            <div className="relative group">
              <div className="absolute inset-0 bg-secondary/20 blur-[100px] rounded-full scale-150 animate-pulse"></div>
              
              <div className="relative bg-surface-container-highest/60 backdrop-blur-3xl p-10 rounded-xl flex flex-col items-center border border-secondary/20 shadow-2xl">
                <span className="text-7xl mb-4">{moodToEmoji[displayMood]}</span>
                <h2 className="font-headline text-4xl font-black text-white tracking-tight uppercase">
                  {displayMood}
                </h2>
                <p className="text-secondary font-label tracking-widest mt-2 uppercase text-xs">
                  Vibe Detected
                </p>
                <div className="mt-8 flex gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-secondary"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-secondary/40"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-secondary/10"></div>
                </div>
              </div>
            </div>

            {/* Continue Button */}
            <button
              onClick={handleEnterMusicRoom}
              className="mt-8 px-12 py-4 bg-gradient-to-r from-secondary to-secondary-dim text-on-secondary font-headline font-black rounded-full hover:scale-105 active:scale-95 transition-all shadow-xl shadow-secondary/20 uppercase tracking-widest"
            >
              Continue to Room
            </button>
          </section>
        )}

        <section className="max-w-4xl mx-auto mb-16">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-headline text-xl font-bold text-white">Quick Select</h3>
            <span className="h-px flex-1 mx-6 bg-outline-variant/20"></span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {quickMoods.map((mood) => (
              <button
                key={mood.value}
                onClick={() => handleQuickMood(mood.value)}
                className={`group flex flex-col items-center justify-center p-8 rounded-xl transition-all duration-300 border ${
                  selectedQuickMood === mood.value || (!selectedQuickMood && result === mood.value)
                    ? "bg-surface-container-highest border-secondary/40 shadow-[0_0_30px_rgba(0,244,254,0.1)] relative overflow-hidden"
                    : "bg-surface-container border-transparent hover:bg-surface-container-highest"
                } ${mood.value === "focused" ? "col-span-2 md:col-span-1" : ""}`}
                disabled={loading}
              >
                {(selectedQuickMood === mood.value || (!selectedQuickMood && result === mood.value)) && (
                  <div className="absolute inset-0 bg-secondary/5"></div>
                )}
                <span
                  className={`text-4xl mb-4 relative z-10 transition-transform duration-300 ${
                    selectedQuickMood === mood.value || (!selectedQuickMood && result === mood.value)
                      ? ""
                      : "group-hover:scale-125"
                  }`}
                >
                  {mood.emoji}
                </span>
                <span
                  className={`font-label text-xs tracking-widest uppercase relative z-10 ${
                    selectedQuickMood === mood.value || (!selectedQuickMood && result === mood.value)
                      ? "text-secondary font-bold"
                      : `text-on-surface-variant ${mood.hoverClass}`
                  }`}
                >
                  {mood.label}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-surface-container-low rounded-lg p-8 relative overflow-hidden flex flex-col justify-end min-h-[300px]">
            <img
              alt="Dreamy aesthetic with neon lights and plants"
              className="absolute inset-0 w-full h-full object-cover opacity-40 mix-blend-luminosity"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuAvfvWxTuIF6ePTT4QlU_6ySP3F4GSOJVicnbCliqNS7huA3GrcntAPk3ar3hTmqI3aUUNve07Q3FKkU1mS_sF7NetLYNKETHDSl3E0LXnqB1LDvPmT5OowHUPmxgTGsmP33qHr4XX5F1DF5gk2jTWdUw1hFLa-ITlNQpH1uNkMRWI7AFFCPfuL5FIHRbioCfXUtR06IwHxx2RZKrp6aMTOAkAIIT9AEqVZq7baplBjGZ9oQ2aVGXzY0_R-6xwV4hUMLha14yT7CfE"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-surface to-transparent"></div>
            <div className="relative z-10">
              <span className="inline-block px-3 py-1 bg-secondary text-on-secondary text-[10px] font-bold rounded-full mb-4 tracking-widest uppercase">
                Room Preset
              </span>
              <h4 className="font-headline text-3xl font-bold text-white mb-2">Midnight Aquarium</h4>
              <p className="text-on-surface-variant text-sm">
                Deep blues and soft teal pulses. Perfect for winding down.
              </p>
            </div>
          </div>

          <div className="bg-surface-container-highest rounded-lg p-8 flex flex-col items-center justify-center text-center gap-6">
            <div className="w-20 h-20 rounded-full border-2 border-secondary/20 flex items-center justify-center">
              <span className="material-symbols-outlined text-secondary text-4xl">library_music</span>
            </div>
            <div>
              <h4 className="font-headline text-xl font-bold text-white mb-2">Chill Lofi Beats</h4>
              <p className="text-on-surface-variant text-sm px-4">
                AI-curated playlist for your current mental state.
              </p>
            </div>
            <button className="px-6 py-2 border border-outline-variant/30 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-colors">
              Preview Mix
            </button>
          </div>
        </section>
      </main>

      <BottomNavBar activeTab="vibe" />
    </div>
  );
}
