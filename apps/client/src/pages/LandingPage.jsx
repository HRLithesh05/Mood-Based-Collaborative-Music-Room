import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BottomNavBar, QRCodeModal, TopAppBar } from "../components/shared";
import { getSpotifyLoginUrl, readAuthToken } from "../lib/auth";
import { resolvePublicAppOrigin } from "../lib/runtime";

export default function LandingPage() {
  const [showQRModal, setShowQRModal] = useState(false);
  const navigate = useNavigate();
  const isAuthenticated = Boolean(readAuthToken());
  const spotifyLoginUrl = getSpotifyLoginUrl();
  const publicOrigin = resolvePublicAppOrigin();

  const handlePrimaryAction = () => {
    if (isAuthenticated) {
      navigate("/join-create");
      return;
    }

    window.location.href = spotifyLoginUrl;
  };

  return (
    <div className="app-shell landing-page bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
      <TopAppBar
        navItems={[
          { label: "Home", to: "/" },
          { label: "Explore", to: "/join-create" },
          { label: "Pricing", to: "/join-create" },
        ]}
        onQRClick={() => setShowQRModal(true)}
        onProfileClick={() => navigate("/login")}
      />

      <main className="pt-24">
        <section className="hero-section relative min-h-[921px] flex flex-col items-center justify-center px-6 overflow-hidden">
          <div className="absolute top-1/4 -left-20 w-96 h-96 bg-primary/20 rounded-full blur-[120px]"></div>
          <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-secondary/15 rounded-full blur-[120px]"></div>

          <div className="relative z-10 text-center max-w-5xl mx-auto">
            <span className="inline-block px-4 py-1.5 rounded-full bg-surface-container-highest text-secondary text-[10px] font-label uppercase tracking-widest mb-6 border border-outline-variant/15">
              Now Live: Group Sessions
            </span>
            <h1 className="hero-title text-5xl md:text-8xl font-black font-headline tracking-tighter leading-[0.9] mb-8 bg-clip-text text-transparent bg-gradient-to-b from-white to-on-surface-variant">
              The Soundtrack to Your Group&apos;s Mood
            </h1>
            <p className="text-lg md:text-xl text-on-surface-variant max-w-2xl mx-auto mb-12 font-medium">
              Mood Room uses AI to sense the collective energy of your space and curate the perfect auditory landscape in real-time.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <button
                onClick={handlePrimaryAction}
                className="group relative px-10 py-5 bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-bold rounded-full hover:scale-105 active:scale-95 transition-all duration-300 glow-primary flex items-center gap-3"
              >
                {isAuthenticated ? "Go to Rooms" : "Connect with Spotify"}
                <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                  play_circle
                </span>
              </button>
              <button
                onClick={() => navigate("/join-create")}
                className="px-10 py-5 glass-card text-on-surface font-headline font-bold rounded-full hover:bg-surface-container-highest/80 transition-all duration-300 border border-outline-variant/10"
              >
                View Demo
              </button>
            </div>
          </div>

          <div className="mt-20 w-full max-w-6xl mx-auto relative group">
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent z-10"></div>
            <img
              alt="Immersive party"
              className="hero-image w-full h-[500px] object-cover rounded-xl grayscale group-hover:grayscale-0 transition-all duration-700 opacity-40 group-hover:opacity-80"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuABfkslLd-kvQ1RMXA8IqD-Pks7ih4uYvsaMFcwmzQwcAsfSRdAcKXqzv_nba0aR3TuavgsOK3AznbbW8GqZSTlMwJEIHt_YeAbdWKWpkkTtQau-EaDJ-IwqNgOEhYZoxMspT34tTpbVNYaA-5n4K3J6BjLPi4HsJ4pseQS0QtHTtDRscheN8bbWZ7_zJccIpOWwNEghmSxDiyuwsv8sIbADkCugxwiVAo7kgUZ4OqH6mdEi7mAG_TW0CCstgcDAS_-0RbsVLl_VKM"
            />
            <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-full px-6 flex justify-center gap-4 z-20">
              <div className="glass-card p-6 rounded-lg max-w-xs border border-outline-variant/20 shadow-2xl">
                <div className="flex items-center gap-4 mb-3">
                  <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
                    <span className="material-symbols-outlined text-background font-bold">auto_awesome</span>
                  </div>
                  <span className="font-headline font-bold text-sm">Vibe Detected</span>
                </div>
                <p className="text-xs text-on-surface-variant font-medium">
                  Transitioning to &quot;Late Night Deep House&quot; based on group heart-rate and light levels.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-32 px-6 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 feature-grid">
            <div className="md:col-span-8 relative overflow-hidden bg-surface-container-low rounded-xl p-12 group hover:bg-surface-container transition-colors duration-500">
              <div className="relative z-10 h-full flex flex-col justify-between">
                <div>
                  <span className="text-primary font-headline font-bold tracking-widest uppercase text-xs mb-4 block">Core Engine</span>
                  <h3 className="text-4xl font-headline font-extrabold mb-6">Collaborative Moods</h3>
                  <p className="text-on-surface-variant text-lg max-w-md">
                    No more pass the aux. Our collaborative engine blends everyone&apos;s taste into a single, cohesive stream that evolves as the party does.
                  </p>
                </div>
                <div className="mt-12 flex -space-x-4">
                  <img className="w-14 h-14 rounded-full border-4 border-surface-container-low" alt="Participant avatar" src="https://lh3.googleusercontent.com/aida-public/AB6AXuB67pN-B1oQHciO7Ku0BZ2bFrfw4ZrU4FMIbjwIjxxZ6e3F6tFIYj2PZqJkgcujtfN9EzjeJsW1CaUW62kkB0g_ysO_3WsV92n2lO3BeFXA2ZWnciBKfgzA7NYVLrgf06nh8lvsIrZ0GJ4MXMja_KT4dL5lqpHGI8IXALYDRQzfahE3H7GWPCHdKOl1MUnTpbAsJNLGefOAmqBpaNBZScetfMxZKpHNp8jqBSAJfaGYNw66AZvCzTOuGtb4Z8aVblVYmaCcLiZ92Tc" />
                  <img className="w-14 h-14 rounded-full border-4 border-surface-container-low" alt="Participant avatar" src="https://lh3.googleusercontent.com/aida-public/AB6AXuCMH9blQr9ZItIsu-W9v-eoAP55doXVgX5JjJXO8oXWW3SgFZiEdWNu7Ohj8IibMDKsUNfIiKRdDxWvkIiM5esjE7C9M9U0nrP3k4HnNNBBATYP9Hc089hQqu6ESN4Tl1Xxp5gNm0BYmuDuppah43fqzHbalItB3U1y6nsFjE6uTmg4-inSoWazk473-COvDg7VL6qwkrKLHMlbUdOsTRxqZVH6oUoPbiJ3ZQC7nFtffGlmIRsFYR3uMGRkwlkUh9o0JX4ZvKY6ZI0" />
                  <img className="w-14 h-14 rounded-full border-4 border-surface-container-low" alt="Participant avatar" src="https://lh3.googleusercontent.com/aida-public/AB6AXuALu5LCLUCLw-9ihtETmVZVn8v7RmKvRc_d-0MR4SVdx4mC_4ZhBg142QE9uqiPcKi4dKFcP3O70NlSi_mtDN-ZogV_qD59xxbo7OiKqHzj-MVENjBrH0NWMFdR8FeaNsJGZmun4rUtzJthSNVzInyZj_v6sTUO0FN-6BOl5ZcNmW3v-XSgRlyZBfivut10UlDgz65Sig2ltx8oMJ6I6kbTRR9uQ4tIvOtNdE0wSStcdag_b66bMcJKifPsy5Vrxnj1WbcZc28_Jks" />
                  <div className="w-14 h-14 rounded-full bg-surface-container-highest border-4 border-surface-container-low flex items-center justify-center text-xs font-bold">
                    +12
                  </div>
                </div>
              </div>
              <div className="absolute top-0 right-0 w-1/2 h-full opacity-20 group-hover:opacity-40 transition-opacity duration-700">
                <img alt="DJ setup" className="w-full h-full object-cover grayscale" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAW0yWwd6AtQAuWfTtFiflKJu4XsvjlsmskTeQ46jRWszo7OprRFjf0su8na_eY6b31TxEA55NOAGQpoyQoTvG-HxmTT772aaykjfAr-slCvOUDe39I-JUYOWWgmCTiGwq_x9qrwZBUrpAj19ddo0g1SyF1__lttKTJZ9dRZ8wMJRY1QAQZ4cgoby8RroHCIu8I21qKJfG80EcgKRoTmPdGNJjA8CTufy5kUrhCmSE0uxgxKMy5cVG_gZmNofuN6NTnjpA_tQOIKFo" />
              </div>
            </div>

            <div className="md:col-span-4 bg-surface-container-highest rounded-xl p-8 flex flex-col justify-between border border-outline-variant/10 glow-secondary">
              <div className="w-12 h-12 bg-secondary/10 rounded-lg flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-secondary">thumb_up</span>
              </div>
              <div>
                <h3 className="text-2xl font-headline font-bold mb-3">Real-Time Voting</h3>
                <p className="text-on-surface-variant text-sm">Every track is a democracy. The room decides together.</p>
              </div>
            </div>

            <div className="md:col-span-4 bg-[#1a191b] rounded-xl p-8 flex flex-col justify-between border border-outline-variant/5">
              <div className="w-12 h-12 bg-tertiary/10 rounded-lg flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-tertiary">tune</span>
              </div>
              <div>
                <h3 className="text-2xl font-headline font-bold mb-3">Vibe Filters</h3>
                <p className="text-on-surface-variant text-sm">Apply instant room personalities like Neon Greenhouse or Midnight Aquarium.</p>
              </div>
            </div>

            <div className="md:col-span-8 bg-surface-container-low rounded-xl p-12 relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-primary/5"></div>
              <div className="relative z-10">
                <span className="text-secondary font-headline font-bold tracking-widest uppercase text-xs mb-4 block">AI Intelligence</span>
                <h3 className="text-4xl font-headline font-extrabold mb-6">AI-Powered Vibe Detection</h3>
                <p className="text-on-surface-variant text-lg max-w-lg">
                  Mood Room analyzes social cues and mood signals to suggest the best sonic backdrop without lifting a finger.
                </p>
              </div>
              <div className="mt-8 flex items-end gap-1 h-24">
                <div className="w-full bg-secondary/40 rounded-t-full h-1/2"></div>
                <div className="w-full bg-secondary/60 rounded-t-full h-3/4"></div>
                <div className="w-full bg-secondary/80 rounded-t-full h-full"></div>
                <div className="w-full bg-primary/80 rounded-t-full h-[90%]"></div>
                <div className="w-full bg-primary/60 rounded-t-full h-1/2"></div>
                <div className="w-full bg-primary/40 rounded-t-full h-[40%]"></div>
                <div className="w-full bg-primary/20 rounded-t-full h-[20%]"></div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-32 px-6">
          <div className="max-w-5xl mx-auto glass-card rounded-xl p-12 md:p-20 text-center relative overflow-hidden border border-outline-variant/10">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-secondary to-transparent"></div>
            <h2 className="text-4xl md:text-6xl font-headline font-black mb-8">Ready to change the vibe?</h2>
            <p className="text-on-surface-variant text-lg mb-12 max-w-xl mx-auto">
              Join hosts creating unforgettable experiences with intelligent collaborative playback.
            </p>
            <button
              onClick={handlePrimaryAction}
              className="px-12 py-6 bg-white text-background font-headline font-extrabold rounded-full hover:scale-105 transition-transform duration-300 shadow-[0_0_30px_rgba(255,255,255,0.2)]"
            >
              {isAuthenticated ? "Open Rooms" : "Get Started Free"}
            </button>
          </div>
        </section>
      </main>

      <footer className="py-20 bg-surface-container-lowest px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-12 border-t border-outline-variant/10 pt-16">
          <div className="col-span-2 md:col-span-1">
            <span className="text-2xl font-black text-white font-headline mb-6 block">Mood Room</span>
            <p className="text-on-surface-variant text-sm">Elevating every moment through collective sound.</p>
          </div>
          <div>
            <h4 className="font-bold mb-6 text-sm">Product</h4>
            <ul className="space-y-4 text-sm text-on-surface-variant">
              <li>Features</li>
              <li>Integrations</li>
              <li>Pricing</li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold mb-6 text-sm">Resources</h4>
            <ul className="space-y-4 text-sm text-on-surface-variant">
              <li>Community</li>
              <li>Support</li>
              <li>API</li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold mb-6 text-sm">Connect</h4>
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center hover:bg-primary/20 transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-sm">share</span>
              </div>
              <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center hover:bg-primary/20 transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-sm">public</span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      <BottomNavBar activeTab="vibe" />

      <QRCodeModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        roomCode="DEMO"
        roomUrl={`${publicOrigin}/join?code=DEMO`}
      />
    </div>
  );
}
