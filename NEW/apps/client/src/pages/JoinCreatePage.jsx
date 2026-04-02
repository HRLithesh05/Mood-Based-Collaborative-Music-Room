import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createGuestSession, createRoom, getMe, joinRoom } from "../lib/api";
import { isAuthenticated, readAuthUser } from "../lib/auth";
import { saveSession } from "../lib/session";

function normalizeCode(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}

export default function JoinCreatePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const initialUser = useMemo(() => readAuthUser(), []);
  const [displayName, setDisplayName] = useState(initialUser?.displayName || "NeonGuest");
  const [roomName, setRoomName] = useState("");
  const [theme, setTheme] = useState("hype");
  const [joinCode, setJoinCode] = useState(normalizeCode(params.get("code") || ""));
  const [error, setError] = useState("");
  const [busyCreate, setBusyCreate] = useState(false);
  const [busyJoin, setBusyJoin] = useState(false);

  const themeCards = [
    {
      id: "chill",
      icon: "nightlight",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuAzdN2xs5Tx56X2lPWLCAjsUlMiha2GBLP86CdOSkOxbjGesb2GKSY_qppftvriXhsKwkZwLWom_B3HGal_H-9p1uTZqg4lrzCnlFkDIIwAPQQ5SiSxTb5GlHJEOQ-jeXY95wh93FbalFJzE2SMSioiaWjdD1w5FMegR9Lp2coFrohy18_aznqIuDG9aGxT26mqgXS3Xdj0uxtaggXQOMDd94btWIwe1pvnxueUGRCAgBRQSAJp1OUEBmmgh0MsJJbn9YWtzEAgd_Q",
    },
    {
      id: "hype",
      icon: "bolt",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuDbkbsYUpkPMKcNgyK3YEQcgh0FOEtaBDe1WnNUdoOrg2u9LYUBDbv3wT4Pmp5-fqBD-bsNmPCYQI2xsEOfqpOpqVXnT-OHCYXTO6U7L0PyulTxD4cXrNqOOUxAC3nKwHWOk8AemQlzfyLgEl6QueSiKk63M0wncdR7oIs8yJkkuVTCICobZjo1xDsmy8D3-8vw2Bl_y7p4CyyKjUTHReDgNu-dCiSetKDDmbcKVI7LrwZqUN28A_kXtL-aFXc3ReG9UPuhpD6jSr0",
    },
    {
      id: "study",
      icon: "auto_stories",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuBuDQn8qxbZjT62B-UIWIiS--Yt8vqfqZV02ZII-eJCe9zEVfzbrs7tHYxexoHLhPt12RMJ-OKOXTdseYR3VJ2OsqkNqG-cQzvo6EMdh1p4IzRjmGKs96_mdmxzk3FwvrmD9KpbAx5k8jqs_xPYrBZ4x9QQY-nVJF3KHEHsBCc_IcwViAl_CvTGMLsLMTUwCPQq31iRB0XHOW-sYUtgVEwlBJJ_8N_cQJHjn9I-ELUjYK_sqN-Lny71V2TgNbJaswIcZ5GVHwvi5-U",
    },
  ];

  async function ensureAuth(name) {
    if (isAuthenticated()) {
      try {
        const me = await getMe();
        if (me?.user?.displayName === name) {
          return me.user;
        }
      } catch {
      }
    }

    const response = await createGuestSession(name);
    return response.user;
  }

  async function handleCreate() {
    setError("");

    const safeName = displayName.trim();
    if (safeName.length < 2) {
      setError("Please enter a display name (min 2 chars).");
      return;
    }

    if (roomName.trim().length < 2) {
      setError("Please enter a room name (min 2 chars).");
      return;
    }

    setBusyCreate(true);
    try {
      const user = await ensureAuth(safeName);
      const response = await createRoom({
        name: roomName.trim(),
        theme,
      });

      saveSession({
        roomId: response.room.id,
        roomCode: response.room.code,
        userName: user.displayName,
      });

      navigate(`/mood-selection/${response.room.id}`);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not create room.");
    } finally {
      setBusyCreate(false);
    }
  }

  async function handleJoin() {
    setError("");

    const safeName = displayName.trim();
    if (safeName.length < 2) {
      setError("Please enter a display name (min 2 chars).");
      return;
    }

    if (joinCode.length !== 6) {
      setError("Enter a valid 6-character room code.");
      return;
    }

    setBusyJoin(true);
    try {
      const user = await ensureAuth(safeName);
      const response = await joinRoom({ code: joinCode });

      saveSession({
        roomId: response.room.id,
        roomCode: response.room.code,
        userName: user.displayName,
      });

      navigate(`/room/${response.room.id}`);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not join room.");
    } finally {
      setBusyJoin(false);
    }
  }

  return (
    <div className="bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
      <header className="fixed top-0 w-full z-50 bg-[#0e0e0f]/80 backdrop-blur-3xl shadow-[0_0_40px_rgba(138,43,226,0.08)]">
        <div className="flex justify-between items-center px-6 py-4 w-full">
          <div className="flex items-center gap-4">
            <span className="text-2xl font-bold tracking-tighter text-white font-headline">
              Mood Room
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-8 font-headline text-sm tracking-tight">
            <button className="text-[#df8eff]" onClick={() => navigate("/")}>Home</button>
            <button className="text-[#adaaab]">My Rooms</button>
            <button className="text-[#adaaab]">Mood Settings</button>
          </nav>
          <div className="flex items-center gap-4">
            <button className="text-[#adaaab]">
              <span className="material-symbols-outlined">qr_code_2</span>
            </button>
            <button className="text-[#adaaab]">
              <span className="material-symbols-outlined">account_circle</span>
            </button>
          </div>
        </div>
      </header>

      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-primary/10 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-secondary/10 blur-[120px] rounded-full"></div>
      </div>

      <main className="pt-32 pb-24 px-6 max-w-7xl mx-auto">
        <div className="mb-16 text-center md:text-left">
          <h1 className="font-headline text-5xl md:text-7xl font-extrabold tracking-tighter mb-4 leading-none">
            Enter the{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-primary-container">
              Greenhouse.
            </span>
          </h1>
          <p className="text-on-surface-variant text-lg max-w-xl font-body">
            Sync your sounds and illuminate your space. Start a new session or join an existing
            vibe.
          </p>
        </div>

        {error ? (
          <div className="mb-6 px-4 py-3 bg-error/10 border border-error/40 rounded-lg text-error text-sm">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-7 glass-card rounded-xl p-8 md:p-12 ambient-glow-primary border border-white/5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-8">
                <span className="material-symbols-outlined text-primary scale-125">add_circle</span>
                <h2 className="font-headline text-2xl font-bold tracking-tight">Create a Room</h2>
              </div>

              <div className="space-y-10">
                <div className="group">
                  <label className="block text-xs font-label uppercase tracking-widest text-on-surface-variant mb-3">
                    Display Name
                  </label>
                  <input
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    className="w-full bg-surface-container-highest border-0 border-b-2 border-transparent focus:border-secondary focus:ring-0 text-xl font-headline font-semibold py-4 px-0 transition-all placeholder:text-outline/40"
                    placeholder="NeonGuest"
                    type="text"
                  />
                </div>

                <div className="group">
                  <label className="block text-xs font-label uppercase tracking-widest text-on-surface-variant mb-3">
                    Room Name
                  </label>
                  <input
                    value={roomName}
                    onChange={(event) => setRoomName(event.target.value)}
                    className="w-full bg-surface-container-highest border-0 border-b-2 border-transparent focus:border-secondary focus:ring-0 text-xl font-headline font-semibold py-4 px-0 transition-all placeholder:text-outline/40"
                    placeholder="The Midnight Lounge"
                    type="text"
                  />
                </div>

                <div>
                  <label className="block text-xs font-label uppercase tracking-widest text-on-surface-variant mb-6">
                    Select Mood
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {themeCards.map((themeCard) => (
                      <button
                        key={themeCard.id}
                        className={`relative overflow-hidden group rounded-lg aspect-video p-4 flex flex-col justify-end text-left transition-all ${
                          theme === themeCard.id
                            ? "border-2 border-primary ring-4 ring-primary/20"
                            : "border border-white/5 hover:border-primary/50"
                        }`}
                        onClick={() => setTheme(themeCard.id)}
                      >
                        <img
                          className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-110 transition-transform duration-500"
                          src={themeCard.image}
                          alt={themeCard.id}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
                        <div className="relative z-10">
                          <span className="material-symbols-outlined text-primary mb-1">
                            {themeCard.icon}
                          </span>
                          <p className="font-headline font-bold text-lg">{themeCard.id}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-12">
              <button
                className="w-full bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-black py-5 rounded-full text-lg hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-primary/20 uppercase tracking-widest"
                onClick={handleCreate}
                disabled={busyCreate}
              >
                {busyCreate ? "Creating..." : "Launch Room"}
              </button>
            </div>
          </section>

          <section className="lg:col-span-5 glass-card rounded-xl p-8 md:p-12 ambient-glow-secondary border border-white/5 flex flex-col">
            <div className="flex items-center gap-3 mb-8">
              <span className="material-symbols-outlined text-secondary scale-125">sensors</span>
              <h2 className="font-headline text-2xl font-bold tracking-tight">Join a Room</h2>
            </div>
            <div className="flex-grow flex flex-col justify-center">
              <p className="text-on-surface-variant mb-8 font-body leading-relaxed">
                Scanning for active pulses... Enter the 6-digit access code shared by your host to
                sync your stream.
              </p>
              <div className="space-y-8">
                <div className="group">
                  <label className="block text-xs font-label uppercase tracking-widest text-on-surface-variant mb-3">
                    Room Code
                  </label>
                  <div className="flex gap-3">
                    <input
                      value={joinCode}
                      onChange={(event) => setJoinCode(normalizeCode(event.target.value))}
                      className="w-full bg-surface-container-highest border-0 border-b-2 border-transparent focus:border-secondary focus:ring-0 text-3xl font-headline font-black py-4 px-0 transition-all placeholder:text-outline/20 text-center tracking-[1rem]"
                      maxLength={6}
                      placeholder="MD88X"
                      type="text"
                    />
                  </div>
                </div>
                <button
                  className="w-full bg-surface-container-highest text-secondary border border-secondary/30 font-headline font-bold py-5 rounded-full text-lg hover:bg-secondary/10 hover:scale-[1.02] active:scale-95 transition-all uppercase tracking-widest"
                  onClick={handleJoin}
                  disabled={busyJoin}
                >
                  {busyJoin ? "Joining..." : "Join Pulse"}
                </button>
              </div>
            </div>

            <div className="mt-12 pt-8 border-t border-white/5">
              <h3 className="text-[10px] font-label uppercase tracking-[0.2em] text-outline mb-4">
                Recent Sanctuaries
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg hover:bg-white/5 transition-colors cursor-pointer group">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-secondary shadow-[0_0_8px_#00f4fe]"></div>
                    <span className="text-sm font-medium">Cyberpunk Rain Lounge</span>
                  </div>
                  <span className="material-symbols-outlined text-outline group-hover:text-secondary transition-colors">
                    arrow_forward_ios
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg hover:bg-white/5 transition-colors cursor-pointer group">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-outline"></div>
                    <span className="text-sm font-medium text-on-surface-variant">
                      Lofi Hip Hop Study
                    </span>
                  </div>
                  <span className="material-symbols-outlined text-outline group-hover:text-secondary transition-colors">
                    arrow_forward_ios
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <nav className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-50 bg-[#262627]/60 backdrop-blur-[24px] rounded-full flex justify-around items-center h-20 px-4 shadow-[0_0_50px_rgba(0,244,254,0.1)]">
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
