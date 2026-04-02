import { useNavigate } from "react-router-dom";

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
      <header className="fixed top-0 w-full z-50 bg-[#0e0e0f]/80 backdrop-blur-3xl shadow-[0_0_40px_rgba(138,43,226,0.08)]">
        <div className="flex justify-between items-center px-6 py-4 w-full max-w-7xl mx-auto">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold tracking-tighter text-white font-headline">
              Mood Room
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            <button className="text-[#df8eff] font-headline text-sm tracking-tight">Home</button>
            <button className="text-[#adaaab] font-headline text-sm tracking-tight">Explore</button>
            <button className="text-[#adaaab] font-headline text-sm tracking-tight">Pricing</button>
          </nav>
          <div className="flex items-center gap-4">
            <button className="text-[#adaaab]" onClick={() => navigate("/join-create")}>
              <span className="material-symbols-outlined">qr_code_2</span>
            </button>
            <button className="text-[#adaaab]" onClick={() => navigate("/join-create")}>
              <span className="material-symbols-outlined">account_circle</span>
            </button>
          </div>
        </div>
      </header>

      <main className="pt-24">
        <section className="relative min-h-[921px] flex flex-col items-center justify-center px-6 overflow-hidden">
          <div className="absolute top-1/4 -left-20 w-96 h-96 bg-primary/20 rounded-full blur-[120px]"></div>
          <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-secondary/15 rounded-full blur-[120px]"></div>

          <div className="relative z-10 text-center max-w-5xl mx-auto">
            <span className="inline-block px-4 py-1.5 rounded-full bg-surface-container-highest text-secondary text-[10px] font-label uppercase tracking-widest mb-6 border border-outline-variant/15">
              Now Live: Group Sessions
            </span>
            <h1 className="text-5xl md:text-8xl font-black font-headline tracking-tighter leading-[0.9] mb-8 bg-clip-text text-transparent bg-gradient-to-b from-white to-on-surface-variant">
              The Soundtrack to Your Group&apos;s Mood
            </h1>
            <p className="text-lg md:text-xl text-on-surface-variant max-w-2xl mx-auto mb-12 font-medium">
              Mood Room uses AI to sense the collective energy of your space and curate the
              perfect auditory landscape in real-time.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <button
                className="group relative px-10 py-5 bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-bold rounded-full hover:scale-105 active:scale-95 transition-all duration-300 neon-glow-purple flex items-center gap-3"
                onClick={() => navigate("/join-create")}
              >
                Connect with Spotify
                <span
                  className="material-symbols-outlined text-xl"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  play_circle
                </span>
              </button>
              <button
                className="px-10 py-5 glass-card text-on-surface font-headline font-bold rounded-full hover:bg-surface-container-highest/80 transition-all duration-300 border border-outline-variant/10"
                onClick={() => {
                  const section = document.getElementById("features-section");
                  section?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                View Demo
              </button>
            </div>
          </div>

          <div className="mt-20 w-full max-w-6xl mx-auto relative group">
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent z-10"></div>
            <img
              alt="Immersive party"
              className="w-full h-[500px] object-cover rounded-xl grayscale group-hover:grayscale-0 transition-all duration-700 opacity-40 group-hover:opacity-80"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuABfkslLd-kvQ1RMXA8IqD-Pks7ih4uYvsaMFcwmzQwcAsfSRdAcKXqzv_nba0aR3TuavgsOK3AznbbW8GqZSTlMwJEIHt_YeAbdWKWpkkTtQau-EaDJ-IwqNgOEhYZoxMspT34tTpbVNYaA-5n4K3J6BjLPi4HsJ4pseQS0QtHTtDRscheN8bbWZ7_zJccIpOWwNEghmSxDiyuwsv8sIbADkCugxwiVAo7kgUZ4OqH6mdEi7mAG_TW0CCstgcDAS_-0RbsVLl_VKM"
            />
            <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-full px-6 flex justify-center gap-4 z-20">
              <div className="glass-card p-6 rounded-lg max-w-xs border border-outline-variant/20 shadow-2xl">
                <div className="flex items-center gap-4 mb-3">
                  <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
                    <span className="material-symbols-outlined text-background font-bold">
                      auto_awesome
                    </span>
                  </div>
                  <span className="font-headline font-bold text-sm">Vibe Detected</span>
                </div>
                <p className="text-xs text-on-surface-variant font-medium">
                  Transitioning to "Late Night Deep House" based on group heart-rate and light
                  levels.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="features-section" className="py-32 px-6 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-8 relative overflow-hidden bg-surface-container-low rounded-xl p-12 group hover:bg-surface-container transition-colors duration-500">
              <div className="relative z-10 h-full flex flex-col justify-between">
                <div>
                  <span className="text-primary font-headline font-bold tracking-widest uppercase text-xs mb-4 block">
                    Core Engine
                  </span>
                  <h3 className="text-4xl font-headline font-extrabold mb-6">
                    Collaborative Moods
                  </h3>
                  <p className="text-on-surface-variant text-lg max-w-md">
                    No more "pass the aux." Our collaborative engine blends everyone&apos;s taste into
                    a single stream that evolves as the party does.
                  </p>
                </div>
              </div>
            </div>

            <div className="md:col-span-4 bg-surface-container-highest rounded-xl p-8 flex flex-col justify-between border border-outline-variant/10 neon-glow-teal">
              <div className="w-12 h-12 bg-secondary/10 rounded-lg flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-secondary">thumb_up</span>
              </div>
              <div>
                <h3 className="text-2xl font-headline font-bold mb-3">Real-Time Voting</h3>
                <p className="text-on-surface-variant text-sm">
                  Every track is a democracy. Swipe to skip or double-tap to keep the vibe alive.
                </p>
              </div>
            </div>

            <div className="md:col-span-4 bg-[#1a191b] rounded-xl p-8 flex flex-col justify-between border border-outline-variant/5">
              <div className="w-12 h-12 bg-tertiary/10 rounded-lg flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-tertiary">tune</span>
              </div>
              <div>
                <h3 className="text-2xl font-headline font-bold mb-3">Vibe Filters</h3>
                <p className="text-on-surface-variant text-sm">
                  Apply presets like Neon Greenhouse or Deep Sea to warp energy instantly.
                </p>
              </div>
            </div>

            <div className="md:col-span-8 bg-surface-container-low rounded-xl p-12 relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-primary/5"></div>
              <div className="relative z-10">
                <span className="text-secondary font-headline font-bold tracking-widest uppercase text-xs mb-4 block">
                  AI Intelligence
                </span>
                <h3 className="text-4xl font-headline font-extrabold mb-6">
                  AI-Powered Vibe Detection
                </h3>
                <p className="text-on-surface-variant text-lg max-w-lg">
                  Mood Room analyzes context and mood text to suggest the right soundtrack.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-32 px-6">
          <div className="max-w-5xl mx-auto glass-card rounded-xl p-12 md:p-20 text-center relative overflow-hidden border border-outline-variant/10">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-secondary to-transparent"></div>
            <h2 className="text-4xl md:text-6xl font-headline font-black mb-8">
              Ready to change the vibe?
            </h2>
            <p className="text-on-surface-variant text-lg mb-12 max-w-xl mx-auto">
              Join hosts creating unforgettable experiences with intelligent group playback.
            </p>
            <button
              className="px-12 py-6 bg-white text-background font-headline font-extrabold rounded-full hover:scale-105 transition-transform duration-300 shadow-[0_0_30px_rgba(255,255,255,0.2)]"
              onClick={() => navigate("/join-create")}
            >
              Get Started Free
            </button>
          </div>
        </section>
      </main>

      <footer className="py-20 bg-surface-container-lowest px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-12 border-t border-outline-variant/10 pt-16">
          <div className="col-span-2 md:col-span-1">
            <span className="text-2xl font-black text-white font-headline mb-6 block">Mood Room</span>
            <p className="text-on-surface-variant text-sm">
              Elevating every moment through the power of collective sound.
            </p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-20 text-center text-xs text-on-surface-variant/50">
          © 2024 Mood Room. All rights reserved. Built for the Neon Greenhouse.
        </div>
      </footer>

      <nav className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-50 flex justify-around items-center h-20 px-4 bg-[#262627]/60 backdrop-blur-[24px] rounded-full shadow-[0_0_50px_rgba(0,244,254,0.1)]">
        <div className="flex flex-col items-center justify-center text-[#adaaab]">
          <span className="material-symbols-outlined text-2xl">play_circle</span>
          <span className="text-[10px] font-body uppercase tracking-widest mt-1">Player</span>
        </div>
        <div className="flex flex-col items-center justify-center text-[#adaaab]">
          <span className="material-symbols-outlined text-2xl">queue_music</span>
          <span className="text-[10px] font-body uppercase tracking-widest mt-1">Queue</span>
        </div>
        <div className="flex flex-col items-center justify-center text-[#adaaab]">
          <span className="material-symbols-outlined text-2xl">thumb_up</span>
          <span className="text-[10px] font-body uppercase tracking-widest mt-1">Vote</span>
        </div>
        <div className="flex flex-col items-center justify-center text-[#00f4fe] scale-110">
          <span className="material-symbols-outlined text-2xl">auto_awesome</span>
          <span className="text-[10px] font-body uppercase tracking-widest mt-1">Vibe</span>
        </div>
      </nav>
    </div>
  );
}
