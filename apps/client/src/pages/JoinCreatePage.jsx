import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Html5QrcodeScanner } from "html5-qrcode";
import { createGuestSession, createRoom, joinRoom, logout } from "../lib/api";
import { getSpotifyLoginUrl, isAuthenticated, readAuthUser } from "../lib/auth";
import { saveSession } from "../lib/session";

function normalizeRoomCode(value) {
  return String(value || "")
    .trim()
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6);
}

function parseRoomCodeFromScan(decodedValue) {
  const raw = String(decodedValue || "").trim();
  const direct = normalizeRoomCode(raw);
  if (direct.length === 6) {
    return direct;
  }

  try {
    const url = new URL(raw);
    const fromCode = normalizeRoomCode(url.searchParams.get("code") || "");
    if (fromCode.length === 6) {
      return fromCode;
    }

    const fromPath = normalizeRoomCode(url.pathname.split("/").pop() || "");
    if (fromPath.length === 6) {
      return fromPath;
    }
  } catch {
    return "";
  }

  return "";
}

export default function JoinCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [authUser, setAuthUser] = useState(readAuthUser());
  const spotifyLoginUrl = getSpotifyLoginUrl();

  const [roomName, setRoomName] = useState("");
  const [theme, setTheme] = useState("hype");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [joinLoading, setJoinLoading] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [generatedRoomCode, setGeneratedRoomCode] = useState(null);
  const scannerRef = useRef(null);

  const themeOptions = [
    {
      id: "chill",
      label: "chill",
      icon: "nightlight",
      imageUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuAzdN2xs5Tx56X2lPWLCAjsUlMiha2GBLP86CdOSkOxbjGesb2GKSY_qppftvriXhsKwkZwLWom_B3HGal_H-9p1uTZqg4lrzCnlFkDIIwAPQQ5SiSxTb5GlHJEOQ-jeXY95wh93FbalFJzE2SMSioiaWjdD1w5FMegR9Lp2coFrohy18_aznqIuDG9aGxT26mqgXS3Xdj0uxtaggXQOMDd94btWIwe1pvnxueUGRCAgBRQSAJp1OUEBmmgh0MsJJbn9YWtzEAgd_Q",
      imageAlt: "Dark aesthetic interior with soft purple neon lighting and indoor plants casting long shadows"
    },
    {
      id: "hype",
      label: "hype",
      icon: "bolt",
      imageUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuDbkbsYUpkPMKcNgyK3YEQcgh0FOEtaBDe1WnNUdoOrg2u9LYUBDbv3wT4Pmp5-fqBD-bsNmPCYQI2xsEOfqpOpqVXnT-OHCYXTO6U7L0PyulTxD4cXrNqOOUxAC3nKwHWOk8AemQlzfyLgEl6QueSiKk63M0wncdR7oIs8yJkkuVTCICobZjo1xDsmy8D3-8vw2Bl_y7p4CyyKjUTHReDgNu-dCiSetKDDmbcKVI7LrwZqUN28A_kXtL-aFXc3ReG9UPuhpD6jSr0",
      imageAlt: "Dynamic concert lighting with vibrant magenta and blue laser beams piercing through artificial fog"
    },
    {
      id: "study",
      label: "study",
      icon: "auto_stories",
      imageUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuBuDQn8qxbZjT62B-UIWIiS--Yt8vqfqZV02ZII-eJCe9zEVfzbrs7tHYxexoHLhPt12RMJ-OKOXTdseYR3VJ2OsqkNqG-cQzvo6EMdh1p4IzRjmGKs96_mdmxzk3FwvrmD9KpbAx5k8jqs_xPYrBZ4x9QQY-nVJF3KHEHsBCc_IcwViAl_CvTGMLsLMTUwCPQq31iRB0XHOW-sYUtgVEwlBJJ_8N_cQJHjn9I-ELUjYK_sqN-Lny71V2TgNbJaswIcZ5GVHwvi5-U",
      imageAlt: "Minimalist dark wooden desk with a single desk lamp illuminating an open book and a steaming mug"
    }
  ];

  // Handle URL query params for deep linking
  useEffect(() => {
    const queryCode = normalizeRoomCode(
      searchParams.get("code") || searchParams.get("roomCode") || "",
    );
    if (queryCode.length === 6) {
      setJoinCode(queryCode);
    }
  }, [searchParams]);

  const ensureGuestAuth = async (displayName) => {
    const nextName = String(displayName || "Guest").trim();
    const current = readAuthUser();

    if (isAuthenticated() && current && !current.isGuest) {
      setAuthUser(current);
      return current;
    }

    if (
      isAuthenticated() &&
      current?.isGuest &&
      String(current.displayName || "").trim() === nextName
    ) {
      setAuthUser(current);
      return current;
    }

    const response = await createGuestSession(nextName || "Guest");
    setAuthUser(response?.user || readAuthUser());
    return response?.user || null;
  };

  // QR Scanner setup
  useEffect(() => {
    if (!showScanner) {
      return undefined;
    }

    const scanner = new Html5QrcodeScanner(
      "mood-room-qr-scanner",
      {
        fps: 10,
        qrbox: { width: 240, height: 240 },
      },
      false,
    );

    scannerRef.current = scanner;

    scanner.render(
      (decodedText) => {
        const parsedCode = parseRoomCodeFromScan(decodedText);
        if (parsedCode.length !== 6) {
          setError("QR scanned, but no valid 6-character room code was found.");
          return;
        }

        setJoinCode(parsedCode);
        setShowScanner(false);
        setError("");
      },
      () => {},
    );

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
      }
    };
  }, [showScanner]);

  const handleLogout = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  const handleCreate = async () => {
    setError("");

    if (!roomName.trim()) {
      setError("Please enter a room name");
      return;
    }

    if (!isAuthenticated() || !authUser?.hasSpotifyLinked) {
      setError("Host must connect Spotify before creating a room.");
      return;
    }

    setCreateLoading(true);

    try {
      const response = await createRoom({
        name: roomName.trim(),
        theme,
        hostUser: authUser.displayName,
      });

      saveSession({
        roomId: response.room.id,
        userName: authUser.displayName,
        roomCode: response.room.code,
      });

      // Store for QR modal
      setGeneratedRoomCode(response.room.code);
      
      // Show QR modal before navigating
      setShowQRModal(true);
      
      // Navigate after 2 seconds or when modal closed
      setTimeout(() => {
        navigate(`/mood-selection/${response.room.id}`);
      }, 3000);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not create room");
    } finally {
      setCreateLoading(false);
    }
  };

  const handleJoin = async () => {
    setError("");

    if (joinCode.length !== 6) {
      setError("Please enter a valid 6-character room code");
      return;
    }

    setJoinLoading(true);

    try {
      let joinedUserName = authUser?.displayName || "Guest";
      if (!isAuthenticated() || authUser?.isGuest) {
        const guestUser = await ensureGuestAuth(joinedUserName);
        joinedUserName = guestUser?.displayName || joinedUserName;
      }

      const response = await joinRoom({
        code: normalizeRoomCode(joinCode),
        userName: joinedUserName,
      });

      saveSession({
        roomId: response.room.id,
        userName: joinedUserName,
        roomCode: response.room.code,
      });

      navigate(`/room/${response.room.id}`);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not join room");
    } finally {
      setJoinLoading(false);
    }
  };

  return (
    <div className="app-shell join-create-page bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
      {/* Hero Decorative Background */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-primary/10 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-secondary/10 blur-[120px] rounded-full"></div>
      </div>

      {/* Top App Bar */}
      <TopAppBar 
        onQRClick={() => setShowQRModal(true)}
        onProfileClick={() => navigate('/login')}
      />

      <main className="pt-32 pb-24 px-6 max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="mb-16 text-center md:text-left">
          <h1 className="font-headline text-5xl md:text-7xl font-extrabold tracking-tighter mb-4 leading-none">
            Enter the <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-primary-container">Greenhouse.</span>
          </h1>
          <p className="text-on-surface-variant text-lg max-w-xl font-body">
            Sync your sounds and illuminate your space. Start a new session or join an existing vibe.
          </p>
        </div>

        {/* Error Display */}
        {error && (
          <div className="mb-6 glass-card p-4 rounded-lg border border-error/50 bg-error/10">
            <p className="text-error text-sm">{error}</p>
          </div>
        )}

        {/* Main Content: Bento Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Create Room Section (Glass Card) */}
          <GlassCard className="lg:col-span-7 p-8 md:p-12 glow-primary flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-8">
                <span className="material-symbols-outlined text-primary scale-125">add_circle</span>
                <h2 className="font-headline text-2xl font-bold tracking-tight">Create a Room</h2>
              </div>

              <div className="space-y-10">
                {/* Room Name Input */}
                <div className="group">
                  <label className="block text-xs font-label uppercase tracking-widest text-on-surface-variant mb-3">
                    Room Name
                  </label>
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    className="w-full bg-surface-container-highest border-0 border-b-2 border-transparent focus:border-secondary focus:ring-0 text-xl font-headline font-semibold py-4 px-0 transition-all placeholder:text-outline/40"
                    placeholder="The Midnight Lounge"
                  />
                </div>

                {/* Theme Selection */}
                <div>
                  <label className="block text-xs font-label uppercase tracking-widest text-on-surface-variant mb-6">
                    Select Mood
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {themeOptions.map((themeOption) => (
                      <RoomThemeCard
                        key={themeOption.id}
                        theme={themeOption.id}
                        icon={themeOption.icon}
                        label={themeOption.label}
                        imageUrl={themeOption.imageUrl}
                        imageAlt={themeOption.imageAlt}
                        isSelected={theme === themeOption.id}
                        onClick={() => setTheme(themeOption.id)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-12">
              {!authUser?.hasSpotifyLinked ? (
                <a
                  href={spotifyLoginUrl}
                  className="w-full block text-center bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-black py-5 rounded-full text-lg hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-primary/20 uppercase tracking-widest"
                >
                  Connect Spotify to Create
                </a>
              ) : (
                <button
                  onClick={handleCreate}
                  disabled={createLoading}
                  className="w-full bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-black py-5 rounded-full text-lg hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-primary/20 uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {createLoading ? "Creating..." : "Launch Room"}
                </button>
              )}
            </div>
          </GlassCard>

          {/* Join Room Section (Glass Card) */}
          <GlassCard className="lg:col-span-5 p-8 md:p-12 glow-secondary flex flex-col">
            <div className="flex items-center gap-3 mb-8">
              <span className="material-symbols-outlined text-secondary scale-125">sensors</span>
              <h2 className="font-headline text-2xl font-bold tracking-tight">Join a Room</h2>
            </div>

            <div className="flex-grow flex flex-col justify-center">
              <p className="text-on-surface-variant mb-8 font-body leading-relaxed">
                Scanning for active pulses... Enter the 6-digit access code shared by your host to sync your stream.
              </p>

              <div className="space-y-8">
                <div className="group">
                  <label className="block text-xs font-label uppercase tracking-widest text-on-surface-variant mb-3">
                    Room Code
                  </label>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                      maxLength={6}
                      className="w-full bg-surface-container-highest border-0 border-b-2 border-transparent focus:border-secondary focus:ring-0 text-3xl font-headline font-black py-4 px-0 transition-all placeholder:text-outline/20 text-center tracking-[1rem] uppercase"
                      placeholder="MD-88X"
                    />
                  </div>
                </div>

                {/* Scan QR Button */}
                <button
                  onClick={() => setShowScanner(!showScanner)}
                  className="w-full bg-surface-container-highest text-on-surface border border-outline-variant/30 font-headline font-bold py-4 rounded-full text-sm hover:bg-surface-container-high transition-all flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined">{showScanner ? "close" : "qr_code_scanner"}</span>
                  {showScanner ? "Close Scanner" : "Scan QR Code"}
                </button>

                {/* QR Scanner Container */}
                {showScanner && (
                  <div id="mood-room-qr-scanner" className="w-full rounded-lg overflow-hidden"></div>
                )}

                <button
                  onClick={handleJoin}
                  disabled={joinLoading || joinCode.length !== 6}
                  className="w-full bg-surface-container-highest text-secondary border border-secondary/30 font-headline font-bold py-5 rounded-full text-lg hover:bg-secondary/10 hover:scale-[1.02] active:scale-95 transition-all uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {joinLoading ? "Joining..." : "Join Pulse"}
                </button>
              </div>
            </div>

            {/* Recent Rooms Subtle List */}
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
                    <span className="text-sm font-medium text-on-surface-variant">Lofi Hip Hop Study</span>
                  </div>
                  <span className="material-symbols-outlined text-outline group-hover:text-secondary transition-colors">
                    arrow_forward_ios
                  </span>
                </div>
              </div>
            </div>
          </GlassCard>
        </div>
      </main>

      {/* Bottom Navigation (Mobile) */}
      <BottomNavBar activeTab="vibe" />

      {/* QR Code Modal */}
      <QRCodeModal
        isOpen={showQRModal}
        onClose={() => {
          setShowQRModal(false);
          if (generatedRoomCode) {
            navigate(`/mood-selection/${generatedRoomCode}`);
          }
        }}
        roomCode={generatedRoomCode || "DEMO"}
        roomUrl={`${window.location.origin}/join?code=${generatedRoomCode || "DEMO"}`}
      />
    </div>
  );
}
