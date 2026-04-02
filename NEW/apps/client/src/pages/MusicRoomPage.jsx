import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  addTrackToRoomQueue,
  leaveRoom,
  pauseRoom,
  playNextRoomTrack,
  playRoom,
  setRoomVolume,
  voteRoomTrack,
} from "../lib/api";
import { readAuthUser } from "../lib/auth";
import { useRoomState } from "../hooks/useRoomState";
import { clearSession } from "../lib/session";

const AVATARS = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuABe19ZUfnj5s3Thb9rs-zANHcYIoLINynyolejcvQ-YTJ9S4MCeX1OWjOk-f0I8OYxmm5XbZ3bk1LESDl9JleWG5gQ9YGoim3f2PmYMrPPcujwYDn4oKmNXAxAtOaMtEWYmGuud4zqfYHTrGUdeDbJVo4KKdC30dlJByEXyFeaCH_mpKSNKeqU1ihBJ_PGci7XcsGoEIuuWLMa-QyGY82hArfMUbScKo_-TE4sDpLFfXOnxQg8AWFrzcSx14C1KgF0XyjCL_lpYFU",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDrHgzW9Dcj9YoRRrjWbAq2oHaAsRfkh_XM-utU_W6ap7Al-u5DbwIMcLWplUsVUWLryYfiYmoMemGnmBODAAJ-IFtVXIe0-G1jLlwOAK4hr1eR2AUrifpfOYfaLMI9TWnB1QjHVcdD0QXNTvEZtYngi73gWH42G736SSS_IY9-dtsG3AjLWIQgAI62N-tJy8GWzx4rlRUGrOZ-eVkEWzIEkg2F0jaAegSpgRyHAHmvw-UFhQRMm5DOmQo6Q5eOzK5yMKO_Nd0bgBE",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuACDZUGTYEt3wH4Ccs2ajlB6ZOTTNq5kfTQwmd8959YgLvHsF9nE0_qop6YxiuvFBl1Zde56yLyTGLH8QPFYD_2N8Po9e0--ZQP5a5tgURxAqvp-zPQBBY1aZPN7ksyLYVaeQXrdZfzZbttSZ88k9lx4ALCfaf_vTEo0T8YoAUJ-UM_97w_vDKAnegHjlxs3ho-Kd5FeSp251puMdpsopC7NR3WiipIS5-wTsTa-jfrFDw-6HGidaZwOy5__XriBn6ul3uwGxKO9vE",
];

const QUEUE_ARTS = [
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDmLYpqL7t9ou3vf3ttkn81AaL3x0cETzVxZPCOIKWkzVUUM4RaV8zIedgOZ45PXt5iw7eE_u850WEsHaCG2OCxwk-0JzqXbGG3HJw92UV2AkSTx_8xJCGO7gt-Hu_js1CzN0HMtEtWeIZio86IftYs0gCwh5w3BixFIVOpn7UYyTUJNkY3CZetBznTGsf1LGJYU0-qPoE2w8t3FxAEianivzZtHzA6h6jZRucmQrzw8WjsHlNVECH3exZb5BMKPXBpOnsC7aAW0fI",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuBy13qCZfS4NY6_afqTYe--J6mSWJtvAcRIfoQTvuBkdG4XXUvwAocpuJtYRMvoDd83XlkF9smKIMeNthhjBesXpKoCpvQQmgLCa1KxsIrytGCKrbphQ7NDwYyqgvuBAaOZlfGrsue6VNpG3gAY2XtEcaCsI0gRpuR8mPx0lHBzWBeE5SgDGmzTa25FKi7J-lmzfTzwhfiO2o0hq88gKHkqjiZDVcLk5SWrn-uDbJWiUegQKKQIYCl7snT0YqBgBY6Lj2CW4jsYZCI",
  "https://lh3.googleusercontent.com/aida-public/AB6AXuD2dgR52KxBivT0EhPudy_kxiE6eBf_kZMHq6Jo5NETHTlgNyMgv2FhLHf0UvCCJV30jEUuyA-wTN-Wo-DzxCjoLBo0SEG8eTO_7UVBEdWYk4y7j7HmlhNmNLBGX175WEwngZZ8ST-z_RazP2vNUHs9Fn3c_PZ1TgOPHePuXxu1On4TuWUgMI-XZWIhCJf2BqwEdCjH260qp133z10hYnpSrBGhyVzI1d7bRvcYMuaCZwStLnXiYs6MRM49lWWC8vJbSI391M3b5AE",
];

function getMoodText(vibe) {
  if (!vibe?.dominantMood) {
    return "MOSTLY HYPE";
  }

  return `MOSTLY ${String(vibe.dominantMood).toUpperCase()}`;
}

export default function MusicRoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const authUser = readAuthUser();
  const { room, loading, error } = useRoomState(roomId);

  const [actionBusy, setActionBusy] = useState(false);
  const [localError, setLocalError] = useState("");

  const isHost = useMemo(() => {
    return Boolean(room?.hostUserId && authUser?.id && room.hostUserId === authUser.id);
  }, [room?.hostUserId, authUser?.id]);

  async function handlePlayPause() {
    if (!room || !isHost) {
      return;
    }

    setActionBusy(true);
    setLocalError("");
    try {
      if (room.playback.isPlaying) {
        await pauseRoom(roomId);
      } else {
        await playRoom(roomId, room.playback.currentTrack?.id || room.queue?.[0]?.id);
      }
    } catch (err) {
      setLocalError(err?.response?.data?.message || "Playback action failed");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleNext() {
    if (!isHost) {
      return;
    }

    setActionBusy(true);
    setLocalError("");
    try {
      await playNextRoomTrack(roomId);
    } catch (err) {
      setLocalError(err?.response?.data?.message || "Could not skip track");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleVote(vote) {
    const trackId = room?.playback?.currentTrack?.id || room?.queue?.[0]?.id;
    if (!trackId) {
      return;
    }

    setLocalError("");
    try {
      await voteRoomTrack(roomId, { trackId, vote });
    } catch (err) {
      setLocalError(err?.response?.data?.message || "Vote failed");
    }
  }

  async function handleAddQueue() {
    setActionBusy(true);
    setLocalError("");
    try {
      await addTrackToRoomQueue(roomId, "mood", 3);
    } catch (err) {
      setLocalError(err?.response?.data?.message || "Could not add tracks");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleLeave() {
    try {
      await leaveRoom(roomId);
    } catch {
    } finally {
      clearSession();
      navigate("/join-create", { replace: true });
    }
  }

  if (loading) {
    return (
      <div className="bg-background text-on-surface min-h-screen p-8">
        <div className="surface-container-high rounded-xl p-6">Loading room...</div>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="bg-background text-on-surface min-h-screen p-8">
        <div className="surface-container-high rounded-xl p-6">
          <p className="text-error mb-4">{error || "Room not found"}</p>
          <button
            className="px-6 py-3 rounded-full bg-surface-container text-on-surface"
            onClick={() => navigate("/join-create")}
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  const currentTrack = room.playback?.currentTrack;
  const queue = Array.isArray(room.queue) ? room.queue.slice(0, 3) : [];

  return (
    <div
      className="font-body text-on-surface selection:bg-primary selection:text-on-primary min-h-screen"
      style={{
        background:
          "radial-gradient(circle at 50% 0%, rgba(223, 142, 255, 0.08) 0%, rgba(14, 14, 15, 1) 70%)",
      }}
    >
      <header className="fixed top-0 w-full z-50 bg-[#0e0e0f]/80 backdrop-blur-3xl shadow-[0_0_40px_rgba(138,43,226,0.08)]">
        <div className="flex justify-between items-center px-6 py-4 w-full">
          <div className="flex items-center gap-4">
            <span className="text-2xl font-bold tracking-tighter text-white font-headline">
              Mood Room
            </span>
            <div className="hidden md:flex items-center gap-6 ml-8">
              <button
                className="text-[#df8eff] font-headline text-sm tracking-tight"
                onClick={() => navigate("/")}
              >
                Home
              </button>
              <button className="text-[#adaaab] font-headline text-sm tracking-tight">My Rooms</button>
              <button className="text-[#adaaab] font-headline text-sm tracking-tight">Mood Settings</button>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button className="text-[#adaaab]"><span className="material-symbols-outlined">qr_code_2</span></button>
            <button className="text-[#adaaab]"><span className="material-symbols-outlined">account_circle</span></button>
          </div>
        </div>
      </header>

      <aside className="hidden xl:flex fixed left-0 top-0 h-full z-[60] flex-col p-6 bg-[#131314] w-72 rounded-r-[3rem] shadow-2xl shadow-black transition-all ease-in-out duration-300">
        <div className="flex flex-col gap-2 mt-20">
          <div className="flex items-center gap-4 p-4 mb-6">
            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-primary">
              <img alt="User Profile" className="w-full h-full object-cover" src={AVATARS[0]} />
            </div>
            <div>
              <div className="text-white font-black font-headline text-lg">Neon Greenhouse</div>
              <div className="text-on-surface-variant text-xs">Premium Listener</div>
            </div>
          </div>
          <nav className="flex flex-col gap-2">
            <button className="flex items-center gap-4 px-6 py-4 text-[#df8eff] font-bold bg-[#262627] rounded-full text-left">
              <span className="material-symbols-outlined">home</span>
              <span>Home</span>
            </button>
            <button className="flex items-center gap-4 px-6 py-4 text-[#adaaab] rounded-full text-left">
              <span className="material-symbols-outlined">library_music</span>
              <span>My Rooms</span>
            </button>
            <button className="flex items-center gap-4 px-6 py-4 text-[#adaaab] rounded-full text-left">
              <span className="material-symbols-outlined">tune</span>
              <span>Mood Settings</span>
            </button>
            <button
              className="flex items-center gap-4 px-6 py-4 text-error rounded-full text-left"
              onClick={handleLeave}
            >
              <span className="material-symbols-outlined">logout</span>
              <span>Leave Room</span>
            </button>
          </nav>
        </div>
      </aside>

      <main className="pt-24 pb-32 px-4 md:px-8 xl:ml-80 max-w-7xl mx-auto">
        {localError ? (
          <div className="mb-6 px-4 py-3 bg-error/10 border border-error/40 rounded-lg text-error text-sm">
            {localError}
          </div>
        ) : null}

        <section className="mb-12">
          <div className="surface-container-low rounded-xl p-8 flex flex-col items-center justify-center text-center relative overflow-hidden">
            <div className="absolute inset-0 opacity-20 bg-gradient-to-r from-primary via-secondary to-tertiary blur-3xl -z-10 animate-pulse"></div>
            <div className="flex flex-col items-center gap-2">
              <span className="text-on-surface-variant uppercase tracking-[0.2em] text-xs font-bold">
                Current Vibe
              </span>
              <h1 className="font-headline font-extrabold text-5xl md:text-7xl text-white drop-shadow-lg">
                {getMoodText(room.vibe)}
              </h1>
              <div className="flex gap-1 mt-4">
                <div className="h-2 w-12 rounded-full bg-primary glow-primary"></div>
                <div className="h-2 w-12 rounded-full bg-primary glow-primary"></div>
                <div className="h-2 w-12 rounded-full bg-primary glow-primary"></div>
                <div className="h-2 w-12 rounded-full bg-secondary glow-secondary"></div>
                <div className="h-2 w-12 rounded-full bg-surface-container-highest"></div>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <section className="lg:col-span-3 order-3 lg:order-1">
            <h3 className="text-on-surface font-headline font-bold text-xl mb-6 px-2">
              Friends in the Room
            </h3>
            <div className="flex flex-col gap-4">
              {room.participants.slice(0, 3).map((name, index) => (
                <div
                  key={name}
                  className="surface-container rounded-lg p-4 flex items-center gap-4 hover:bg-surface-container-highest transition-colors cursor-pointer group"
                >
                  <div className="relative">
                    <img alt="Friend" className="w-10 h-10 rounded-full" src={AVATARS[index % AVATARS.length]} />
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-secondary rounded-full border-2 border-surface"></div>
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-bold text-white group-hover:text-primary transition-colors">
                      {name}
                    </div>
                    <div className="text-[10px] text-primary flex items-center gap-1">
                      <span
                        className="material-symbols-outlined text-[12px]"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        auto_awesome
                      </span>
                      <span>{name === room.hostUser ? "Host" : "Listening"}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 order-1 lg:order-2">
            <div className="surface-container-highest rounded-xl p-8 glow-primary relative overflow-hidden flex flex-col items-center">
              <div className="w-full aspect-square max-w-[320px] rounded-lg shadow-2xl mb-8 overflow-hidden relative group">
                <img
                  alt="Album Art"
                  className="w-full h-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuApO7Y-qQgprSiJyQblg3O0DFLIBl-JnXFzUrjkH2VE6jaJGYpSGqLFQUXNLSwx_aRtxcoz8XVILJ-6Li8sIf0TzH5QnlrJbJSF4dmbkNlJiiL3JW8AMOVrC_EajH0G1LsckW7z8MeVLiVXGSFX4uP_Kx1Q1zg2xAuYLB3kUgmDlP5P80LB0YqeiwagKQB9YOvdIQJZIh-rcufoQGbxXpFwu1BTaEF5voZQYC96phkAinpvlkyxs9ytuq8WZ5Ic9OnosGrBF1gMwO4"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
              </div>
              <div className="text-center mb-8">
                <h2 className="font-headline font-extrabold text-3xl text-white mb-2">
                  {currentTrack?.name || "Electric Dreams"}
                </h2>
                <p className="text-primary font-medium tracking-wide">
                  {currentTrack?.artist || "PHANTOM ARCHIVES"}
                </p>
              </div>

              <div className="flex gap-6 w-full max-w-sm">
                <button
                  className="flex-1 aspect-square md:aspect-auto md:h-20 bg-surface-container-low hover:bg-secondary/20 rounded-xl flex flex-col items-center justify-center transition-all group border border-outline-variant/10 active:scale-95"
                  onClick={() => handleVote("dope")}
                >
                  <span
                    className="material-symbols-outlined text-4xl mb-1 text-on-surface-variant group-hover:text-secondary transition-colors"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    thumb_up
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant group-hover:text-white">
                    Dope
                  </span>
                </button>
                <button
                  className="flex-1 aspect-square md:aspect-auto md:h-20 bg-surface-container-low hover:bg-error/20 rounded-xl flex flex-col items-center justify-center transition-all group border border-outline-variant/10 active:scale-95"
                  onClick={() => handleVote("drop")}
                >
                  <span
                    className="material-symbols-outlined text-4xl mb-1 text-on-surface-variant group-hover:text-error transition-colors"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    thumb_down
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-on-surface-variant group-hover:text-white">
                    Drop
                  </span>
                </button>
              </div>

              <div className="w-full mt-10 px-4">
                <div className="h-1.5 w-full bg-surface-container-low rounded-full overflow-hidden">
                  <div className="h-full bg-primary w-2/3 shadow-[0_0_10px_rgba(223,142,255,1)]"></div>
                </div>
                <div className="flex justify-between mt-2">
                  <span className="text-[10px] text-on-surface-variant font-bold">2:45</span>
                  <span className="text-[10px] text-on-surface-variant font-bold">4:12</span>
                </div>
              </div>

              <div className="w-full mt-8 flex flex-wrap gap-3 justify-center">
                <button
                  className="px-8 py-3 rounded-full bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-bold"
                  onClick={handlePlayPause}
                  disabled={!isHost || actionBusy}
                >
                  {room.playback.isPlaying ? "Pause" : "Play"}
                </button>
                <button
                  className="px-8 py-3 rounded-full bg-surface-container-high border border-outline-variant/20 text-on-surface font-headline font-bold"
                  onClick={handleNext}
                  disabled={!isHost || actionBusy}
                >
                  Next
                </button>
                <div className="w-full max-w-sm">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={room.playback.volume}
                    onChange={(event) => setRoomVolume(roomId, Number(event.target.value))}
                    disabled={!isHost}
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-3 order-2 lg:order-3">
            <div className="flex justify-between items-center mb-6 px-2">
              <h3 className="text-on-surface font-headline font-bold text-xl">Up Next</h3>
              <span className="text-secondary text-xs font-bold uppercase tracking-widest">Live Voting</span>
            </div>
            <div className="flex flex-col gap-4">
              {queue.length === 0 ? (
                <div className="surface-container rounded-lg p-4 text-on-surface-variant text-sm">
                  Queue is empty. Tap add to queue.
                </div>
              ) : (
                queue.map((track, index) => (
                  <div
                    key={track.id}
                    className={`surface-container rounded-lg p-3 flex items-center gap-3 relative group ${
                      index === 1 ? "opacity-80" : index === 2 ? "opacity-60" : ""
                    }`}
                  >
                    <div className="w-12 h-12 rounded bg-surface-container-highest overflow-hidden shrink-0">
                      <img
                        alt="Queue Art"
                        className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all"
                        src={QUEUE_ARTS[index % QUEUE_ARTS.length]}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-white truncate">{track.name}</div>
                      <div className="text-[10px] text-on-surface-variant truncate">{track.artist}</div>
                    </div>
                    <div className="flex flex-col items-center justify-center bg-surface-container-low rounded-md px-2 py-1 min-w-[36px]">
                      <span
                        className="material-symbols-outlined text-secondary text-lg"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        expand_less
                      </span>
                      <span className="text-[10px] font-bold text-white">{track.voteScore || 0}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <button
              className="w-full mt-6 py-4 rounded-full bg-surface-container-highest text-on-surface-variant text-xs font-bold uppercase tracking-[0.2em] hover:text-white transition-colors border border-outline-variant/10"
              onClick={handleAddQueue}
              disabled={actionBusy}
            >
              {actionBusy ? "Adding..." : "Add to Queue"}
            </button>
          </section>
        </div>
      </main>

      <nav className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-50 flex justify-around items-center h-20 px-4 bg-[#262627]/60 backdrop-blur-[24px] rounded-full shadow-[0_0_50px_rgba(0,244,254,0.1)]">
        <button className="flex flex-col items-center justify-center text-[#00f4fe] scale-110">
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
            play_circle
          </span>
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
        <button className="flex flex-col items-center justify-center text-[#adaaab]">
          <span className="material-symbols-outlined">auto_awesome</span>
          <span className="text-[10px] font-body uppercase tracking-widest mt-1">Vibe</span>
        </button>
      </nav>

      <button
        className="fixed right-6 bottom-32 md:bottom-12 z-40 w-16 h-16 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-on-primary-container shadow-2xl hover:scale-110 active:scale-95 transition-all glow-primary"
        onClick={handleAddQueue}
        disabled={actionBusy}
      >
        <span className="material-symbols-outlined text-3xl">add</span>
      </button>
    </div>
  );
}
