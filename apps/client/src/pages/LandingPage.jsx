import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { TopAppBar, BottomNavBar, QRCodeModal } from "../components/shared";
import { readAuthToken, getSpotifyLoginUrl } from "../lib/auth";

export default function LandingPage() {
  const [showQRModal, setShowQRModal] = useState(false);
  const navigate = useNavigate();
  const isAuthenticated = !!readAuthToken();
  const spotifyLoginUrl = getSpotifyLoginUrl();

  const handleGetStarted = () => {
    if (isAuthenticated) {
      navigate('/join-create');
    } else {
      window.location.href = spotifyLoginUrl;
    }
  };

  return (
    <div className="app-shell landing-page bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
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
          <p className="text-on-surface-variant text-lg max-w-xl font-body mb-8">
            Sync your sounds and illuminate your space. Start a new session or join an existing vibe.
          </p>
          <div className="flex flex-col sm:flex-row gap-4">
            <button
              onClick={handleGetStarted}
              className="px-10 py-5 bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-black rounded-full text-lg hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-primary/20 uppercase tracking-widest"
            >
              {isAuthenticated ? 'Go to Rooms' : 'Get Started'}
            </button>
            <Link
              to="/join-create"
              className="px-10 py-5 glass-card text-on-surface font-headline font-bold rounded-full hover:bg-surface-container-highest/80 transition-all duration-300 border border-outline-variant/10 text-center"
            >
              Explore Features
            </Link>
          </div>
        </div>

        {/* Hero Image Section */}
        <div className="relative w-full max-w-6xl mx-auto mb-32 group">
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent z-10"></div>
          <img 
            alt="Immersive party atmosphere" 
            className="w-full h-[400px] md:h-[500px] object-cover rounded-xl grayscale group-hover:grayscale-0 transition-all duration-700 opacity-40 group-hover:opacity-80"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuABfkslLd-kvQ1RMXA8IqD-Pks7ih4uYvsaMFcwmzQwcAsfSRdAcKXqzv_nba0aR3TuavgsOK3AznbbW8GqZSTlMwJEIHt_YeAbdWKWpkkTtQau-EaDJ-IwqNgOEhYZoxMspT34tTpbVNYaA-5n4K3J6BjLPi4HsJ4pseQS0QtHTtDRscheN8bbWZ7_zJccIpOWwNEghmSxDiyuwsv8sIbADkCugxwiVAo7kgUZ4OqH6mdEi7mAG_TW0CCstgcDAS_-0RbsVLl_VKM"
          />
        </div>

        {/* Features Section */}
        <section className="py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Feature Card 1 */}
            <div className="glass-card p-8 rounded-xl border border-white/5 hover:border-primary/20 transition-all">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-primary">auto_awesome</span>
              </div>
              <h3 className="font-headline text-xl font-bold mb-3">AI Mood Detection</h3>
              <p className="text-on-surface-variant text-sm">
                Advanced AI analyzes your input to detect the perfect vibe for your room.
              </p>
            </div>

            {/* Feature Card 2 */}
            <div className="glass-card p-8 rounded-xl border border-white/5 hover:border-secondary/20 transition-all glow-secondary">
              <div className="w-12 h-12 bg-secondary/10 rounded-lg flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-secondary">thumb_up</span>
              </div>
              <h3 className="font-headline text-xl font-bold mb-3">Collaborative Voting</h3>
              <p className="text-on-surface-variant text-sm">
                Everyone in the room can vote on tracks to shape the perfect playlist together.
              </p>
            </div>

            {/* Feature Card 3 */}
            <div className="glass-card p-8 rounded-xl border border-white/5 hover:border-tertiary/20 transition-all">
              <div className="w-12 h-12 bg-tertiary/10 rounded-lg flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-tertiary">sensors</span>
              </div>
              <h3 className="font-headline text-xl font-bold mb-3">Real-time Sync</h3>
              <p className="text-on-surface-variant text-sm">
                All devices stay perfectly synced with instant WebSocket updates.
              </p>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20 text-center">
          <div className="glass-card rounded-xl p-12 md:p-20 border border-outline-variant/10 glow-primary">
            <h2 className="font-headline text-4xl md:text-6xl font-black mb-6">
              Ready to change the vibe?
            </h2>
            <p className="text-on-surface-variant text-lg mb-10 max-w-2xl mx-auto">
              Create a room and start collaborative music instantly with live mood syncing.
            </p>
            <button
              onClick={handleGetStarted}
              className="inline-block px-12 py-6 bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-extrabold rounded-full hover:scale-105 transition-transform duration-300 shadow-[0_0_30px_rgba(223,142,255,0.3)] uppercase tracking-widest"
            >
              Launch Your Room
            </button>
          </div>
        </section>
      </main>

      {/* Bottom Navigation (Mobile) */}
      <BottomNavBar activeTab="vibe" />

      {/* QR Code Modal */}
      <QRCodeModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        roomCode="DEMO"
        roomUrl={`${window.location.origin}/join?code=DEMO`}
      />
    </div>
  );
}
