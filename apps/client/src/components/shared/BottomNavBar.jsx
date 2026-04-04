export default function BottomNavBar({ activeTab = 'vibe' }) {
  const tabs = [
    { id: 'player', icon: 'play_circle', label: 'Player' },
    { id: 'queue', icon: 'queue_music', label: 'Queue' },
    { id: 'vote', icon: 'thumb_up', label: 'Vote' },
    { id: 'vibe', icon: 'auto_awesome', label: 'Vibe' },
  ];

  return (
    <nav className="bottom-nav-shell md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-50 bg-[#262627]/60 backdrop-blur-[24px] rounded-full flex justify-around items-center h-20 px-4 shadow-[0_0_50px_rgba(0,244,254,0.1)]">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={`bottom-nav-tab relative flex flex-col items-center justify-center transition-all duration-100 ${
            activeTab === tab.id
              ? 'is-active text-secondary scale-110'
              : 'text-on-surface-variant hover:text-on-surface'
          } active:scale-90`}
        >
          <span className="bottom-nav-pill" aria-hidden="true"></span>
          <span 
            className="material-symbols-outlined"
            style={activeTab === tab.id ? { fontVariationSettings: "'FILL' 1" } : {}}
          >
            {tab.icon}
          </span>
          <span className="text-[10px] font-label uppercase tracking-widest mt-1">
            {tab.label}
          </span>
        </button>
      ))}
    </nav>
  );
}
