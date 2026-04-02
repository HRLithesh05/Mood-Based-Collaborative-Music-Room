import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { submitMood } from "../lib/api";
import { readSession } from "../lib/session";

const QUICK_MOODS = ["happy", "chill", "sad", "hype", "focused"];
const MOOD_EMOJI = {
  happy: "😊",
  chill: "😌",
  sad: "🌊",
  hype: "🔥",
  focused: "🧠",
};

export default function MoodSelectionPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const session = readSession();

  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!session?.roomId || !session?.userName) {
      navigate("/join-create", { replace: true });
    }
  }, [navigate, session]);

  async function submitByText() {
    setError("");
    if (!text.trim()) {
      setError("Type something about your mood first.");
      return;
    }

    setBusy(true);
    try {
      const response = await submitMood(roomId, { text: text.trim() });
      setResult(response.mood);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not detect mood.");
    } finally {
      setBusy(false);
    }
  }

  async function submitQuickMood(mood) {
    setError("");
    setBusy(true);
    try {
      const response = await submitMood(roomId, { mood });
      setResult(response.mood);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not submit mood.");
    } finally {
      setBusy(false);
    }
  }

  const activeMood = result?.mood || "chill";

  return (
    <div className="bg-background text-on-surface font-body selection:bg-primary selection:text-on-primary min-h-screen">
      <header className="fixed top-0 w-full z-50 bg-[#0e0e0f]/80 backdrop-blur-3xl shadow-[0_0_40px_rgba(138,43,226,0.08)]">
        <div className="flex justify-between items-center px-6 py-4 w-full">
          <div className="flex items-center gap-4">
            <span className="text-2xl font-bold tracking-tighter text-white font-headline">
              Mood Room
            </span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <nav className="flex gap-6 font-headline text-sm tracking-tight">
              <button className="text-[#df8eff]" onClick={() => navigate("/")}>Home</button>
              <button className="text-[#adaaab]">My Rooms</button>
              <button className="text-[#adaaab]">Mood Settings</button>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <button className="p-2 text-[#adaaab]">
              <span className="material-symbols-outlined">qr_code_2</span>
            </button>
            <button className="p-2 text-[#adaaab]">
              <span className="material-symbols-outlined">account_circle</span>
            </button>
          </div>
        </div>
      </header>

      <main className="pt-24 pb-32 min-h-screen px-6 max-w-5xl mx-auto relative overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] glow-aura pointer-events-none -z-10"></div>

        <section className="flex flex-col items-center text-center mt-12 mb-20">
          <h1 className="font-headline text-5xl md:text-7xl font-extrabold tracking-tight mb-4 text-white leading-[1.1]">
            How are you <span className="text-secondary italic">feeling</span> right now?
          </h1>
          <p className="text-on-surface-variant text-lg max-w-xl mb-12">
            Type your thoughts or let our AI analyze your vibe to curate the perfect digital
            ecosystem for your room.
          </p>

          <div className="w-full max-w-2xl bg-surface-container-low rounded-xl p-6 md:p-8 mood-input-focus transition-all duration-500 border border-outline-variant/10">
            <div className="relative group">
              <textarea
                className="w-full bg-transparent border-none focus:ring-0 text-2xl md:text-3xl font-medium placeholder:text-surface-container-highest resize-none h-32 md:h-40 text-on-surface"
                placeholder="just got out of a 3 hour exam and i'm cooked"
                value={text}
                onChange={(event) => setText(event.target.value)}
              ></textarea>
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-secondary to-transparent opacity-30 group-focus-within:opacity-100 transition-opacity"></div>
            </div>
            <div className="flex flex-col md:flex-row items-center justify-between mt-8 gap-4">
              <div className="flex items-center gap-2 text-on-surface-variant font-label text-sm">
                <span
                  className="material-symbols-outlined text-secondary"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  auto_awesome
                </span>
                AI Listening...
              </div>
              <button
                className="w-full md:w-auto px-10 py-4 bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-bold rounded-full hover:scale-105 active:scale-95 transition-all duration-200 shadow-[0_0_20px_rgba(223,142,255,0.3)]"
                onClick={submitByText}
                disabled={busy}
              >
                {busy ? "Detecting..." : "Detect My Vibe"}
              </button>
            </div>
          </div>

          {error ? (
            <div className="mt-6 w-full max-w-2xl px-4 py-3 bg-error/10 border border-error/40 rounded-lg text-error text-sm text-left">
              {error}
            </div>
          ) : null}
        </section>

        <section className="mb-24 flex flex-col items-center">
          <div className="relative group">
            <div className="absolute inset-0 bg-secondary/20 blur-[100px] rounded-full scale-150 animate-pulse"></div>
            <div className="relative bg-surface-container-highest/60 backdrop-blur-3xl p-10 rounded-xl flex flex-col items-center border border-secondary/20 shadow-2xl">
              <span className="text-7xl mb-4">{MOOD_EMOJI[activeMood]}</span>
              <h2 className="font-headline text-4xl font-black text-white tracking-tight uppercase">
                {activeMood}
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

          <button
            className="mt-8 px-8 py-3 rounded-full bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-bold"
            onClick={() => navigate(`/room/${roomId}`)}
          >
            Continue to Room
          </button>
        </section>

        <section className="max-w-4xl mx-auto mb-16">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-headline text-xl font-bold text-white">Quick Select</h3>
            <span className="h-px flex-1 mx-6 bg-outline-variant/20"></span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {QUICK_MOODS.map((mood) => (
              <button
                key={mood}
                className={`group flex flex-col items-center justify-center p-8 rounded-xl transition-all duration-300 border ${
                  activeMood === mood
                    ? "bg-surface-container-highest border-secondary/40 shadow-[0_0_30px_rgba(0,244,254,0.1)]"
                    : "bg-surface-container border-transparent hover:bg-surface-container-highest hover:border-primary/20"
                }`}
                onClick={() => submitQuickMood(mood)}
                disabled={busy}
              >
                <span className="text-4xl mb-4">{MOOD_EMOJI[mood]}</span>
                <span className="font-label text-xs tracking-widest uppercase text-on-surface-variant group-hover:text-primary">
                  {mood}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-surface-container-low rounded-lg p-8 relative overflow-hidden flex flex-col justify-end min-h-[300px]">
            <img
              alt=""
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

      <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-50 flex justify-around items-center h-20 px-4 bg-[#262627]/60 backdrop-blur-[24px] rounded-full shadow-[0_0_50px_rgba(0,244,254,0.1)]">
        <button className="flex flex-col items-center justify-center text-[#adaaab]">
          <span className="material-symbols-outlined">play_circle</span>
          <span className="text-[10px] font-body uppercase tracking-widest mt-1">Player</span>
        </button>
        <button className="flex flex-col items-center justify-center text-[#adaaab]">
          <span className="material-symbols-outlined">queue_music</span>
          <span className="text-[10px] font-body uppercase tracking-widest mt-1">Queue</span>
        </button>
        <button className="flex flex-col items-center justify-center text-[#adaaab]">
          <span className="material-symbols-outlined">thumb_up</span>
          <span className="text-[10px] font-body uppercase tracking-widest mt-1">Vote</span>
        </button>
        <button className="flex flex-col items-center justify-center text-[#00f4fe] scale-110">
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
            auto_awesome
          </span>
          <span className="text-[10px] font-body uppercase tracking-widest mt-1">Vibe</span>
        </button>
      </nav>
    </div>
  );
}
