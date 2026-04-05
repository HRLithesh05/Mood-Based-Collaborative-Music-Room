import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BottomNavBar, TopAppBar } from "../components/shared";
import { getRoom } from "../lib/api";
import { clearSession, readSession } from "../lib/session";

export default function MyRoomsPage() {
  const navigate = useNavigate();
  const session = readSession();
  const [activeRoom, setActiveRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadRoom = async () => {
      if (!session?.roomId) {
        if (mounted) {
          setLoading(false);
        }
        return;
      }

      try {
        setLoading(true);
        const response = await getRoom(session.roomId);
        if (!mounted) {
          return;
        }

        setActiveRoom(response?.room || null);
        setError("");
      } catch (err) {
        if (!mounted) {
          return;
        }

        setActiveRoom(null);
        setError(err?.response?.data?.message || "Could not load your active room.");
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadRoom();

    return () => {
      mounted = false;
    };
  }, [session?.roomId]);

  const handleClear = () => {
    clearSession();
    setActiveRoom(null);
    setError("");
  };

  return (
    <div className="app-shell bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
      <TopAppBar
        navItems={[
          { label: "Home", to: "/" },
          { label: "My Rooms", to: "/my-rooms" },
          { label: "Explore", to: "/join-create" },
        ]}
        onQRClick={() => navigate("/join-create")}
        onProfileClick={() => navigate("/login")}
      />

      <main className="pt-28 pb-28 px-6 max-w-5xl mx-auto">
        <section className="mb-10">
          <h1 className="font-headline text-5xl md:text-6xl font-extrabold tracking-tight mb-3">
            My Rooms
          </h1>
          <p className="text-on-surface-variant text-lg">
            Jump back into your ongoing room instantly.
          </p>
        </section>

        {loading && (
          <div className="glass-card rounded-xl p-8 border border-outline-variant/10">
            <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-on-surface-variant">Checking your active room...</p>
          </div>
        )}

        {!loading && !session?.roomId && (
          <div className="glass-card rounded-xl p-8 border border-outline-variant/10">
            <h2 className="font-headline text-2xl font-bold mb-2">No ongoing room found</h2>
            <p className="text-on-surface-variant mb-6">
              Start a new room or join with a code to see it listed here.
            </p>
            <button
              type="button"
              onClick={() => navigate("/join-create")}
              className="px-8 py-3 rounded-full bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-bold hover:scale-105 transition-all"
            >
              Go to Join/Create
            </button>
          </div>
        )}

        {!loading && session?.roomId && activeRoom && (
          <div className="glass-card rounded-xl p-8 border border-secondary/20 shadow-[0_0_40px_rgba(0,244,254,0.1)]">
            <p className="text-[10px] uppercase tracking-[0.2em] text-secondary font-bold mb-3">Ongoing Room</p>
            <h2 className="font-headline text-3xl md:text-4xl font-extrabold mb-2">
              {activeRoom?.name || "Music Room"}
            </h2>
            <p className="text-on-surface-variant mb-8">
              Code: <span className="font-bold tracking-wider text-white">{activeRoom?.code || session?.roomCode || "------"}</span>
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => navigate(`/room/${activeRoom.id}`)}
                className="px-8 py-3 rounded-full bg-gradient-to-r from-secondary to-secondary-dim text-on-secondary font-headline font-bold hover:scale-105 transition-all"
              >
                Rejoin Room
              </button>
              <button
                type="button"
                onClick={() => navigate(`/mood-selection/${activeRoom.id}`)}
                className="px-8 py-3 rounded-full bg-surface-container border border-outline-variant/20 font-headline font-bold hover:bg-surface-container-highest transition-all"
              >
                Mood Settings
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-8 py-3 rounded-full bg-surface-container border border-outline-variant/20 text-on-surface-variant font-headline font-bold hover:text-white hover:bg-surface-container-highest transition-all"
              >
                Clear Room Cache
              </button>
            </div>
          </div>
        )}

        {!loading && session?.roomId && !activeRoom && (
          <div className="glass-card rounded-xl p-8 border border-error/30 bg-error/10">
            <h2 className="font-headline text-2xl font-bold mb-2">Saved room is unavailable</h2>
            <p className="text-on-surface-variant mb-6">
              {error || "The room may have ended or the code is no longer valid."}
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => navigate("/join-create")}
                className="px-8 py-3 rounded-full bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-bold hover:scale-105 transition-all"
              >
                Find Another Room
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-8 py-3 rounded-full bg-surface-container border border-outline-variant/20 font-headline font-bold hover:bg-surface-container-highest transition-all"
              >
                Remove Saved Room
              </button>
            </div>
          </div>
        )}
      </main>

      <BottomNavBar activeTab="queue" />
    </div>
  );
}
