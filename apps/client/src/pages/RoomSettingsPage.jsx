import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BottomNavBar, TopAppBar } from "../components/shared";
import { getRoom, updateRoomSettings } from "../lib/api";

export default function RoomSettingsPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const [roomName, setRoomName] = useState("");
  const [theme, setTheme] = useState("chill");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      if (!roomId) {
        if (mounted) {
          setLoading(false);
          setError("Missing room id.");
        }
        return;
      }

      try {
        setLoading(true);
        const response = await getRoom(roomId);
        if (!mounted) {
          return;
        }

        const nextRoom = response?.room || null;
        setRoom(nextRoom);
        setRoomName(String(nextRoom?.name || ""));
        setTheme(String(nextRoom?.theme || "chill"));
        setError("");
      } catch (err) {
        if (!mounted) {
          return;
        }

        setError(err?.response?.data?.message || "Could not load room settings.");
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [roomId]);

  const handleSave = async () => {
    if (!roomId) {
      return;
    }

    if (String(roomName || "").trim().length < 2) {
      setError("Room name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await updateRoomSettings(roomId, {
        name: String(roomName || "").trim(),
        theme: String(theme || "chill"),
      });

      setRoom(response?.room || room);
      navigate(`/room/${roomId}`);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not save room settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="app-shell bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
      <TopAppBar
        navItems={[
          { label: "Home", to: "/" },
          { label: "My Rooms", to: "/my-rooms" },
          { label: "Room", to: roomId ? `/room/${roomId}` : "/join-create" },
        ]}
        onQRClick={() => navigate(roomId ? `/room/${roomId}` : "/join-create")}
        onProfileClick={() => navigate("/login")}
      />

      <main className="pt-28 pb-28 px-6 max-w-3xl mx-auto">
        <section className="mb-8">
          <h1 className="font-headline text-4xl md:text-5xl font-extrabold tracking-tight mb-2">
            Room Settings
          </h1>
          <p className="text-on-surface-variant">
            Update room details and jump back to live playback.
          </p>
        </section>

        {loading ? (
          <div className="glass-card rounded-xl p-8 border border-outline-variant/10">
            <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-on-surface-variant">Loading settings...</p>
          </div>
        ) : (
          <div className="glass-card rounded-xl p-8 border border-outline-variant/10">
            {error && (
              <div className="mb-6 rounded-lg border border-error/40 bg-error/10 p-3 text-sm text-error">
                {error}
              </div>
            )}

            <div className="space-y-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                  Room Name
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(event) => setRoomName(event.target.value.slice(0, 80))}
                  className="w-full bg-surface-container-highest border-0 border-b-2 border-transparent focus:border-secondary focus:ring-0 py-3 px-4 rounded-lg"
                  placeholder="My Chill Room"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                  Theme
                </label>
                <select
                  value={theme}
                  onChange={(event) => setTheme(event.target.value)}
                  className="w-full bg-surface-container-highest border-0 border-b-2 border-transparent focus:border-secondary focus:ring-0 py-3 px-4 rounded-lg"
                >
                  <option value="chill">Chill</option>
                  <option value="hype">Hype</option>
                  <option value="study">Study</option>
                </select>
              </div>
            </div>

            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-8 py-3 rounded-full bg-gradient-to-r from-secondary to-secondary-dim text-on-secondary font-headline font-bold hover:scale-105 transition-all disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Settings"}
              </button>
              <button
                type="button"
                onClick={() => navigate(roomId ? `/room/${roomId}` : "/join-create")}
                className="px-8 py-3 rounded-full bg-surface-container border border-outline-variant/20 font-headline font-bold hover:bg-surface-container-highest transition-all"
              >
                Back to Room
              </button>
            </div>

            {room?.code && (
              <p className="mt-6 text-xs uppercase tracking-widest text-on-surface-variant">
                Room Code: {room.code}
              </p>
            )}
          </div>
        )}
      </main>

      <BottomNavBar activeTab="vibe" />
    </div>
  );
}
