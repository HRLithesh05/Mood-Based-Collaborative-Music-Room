import { Link } from 'react-router-dom';

const defaultNavItems = [
  { label: 'Home', to: '/' },
  { label: 'My Rooms', to: '/join-create' },
  { label: 'Mood Settings', to: '/join-create' },
];

export default function TopAppBar({ onQRClick, onProfileClick, navItems = defaultNavItems }) {
  return (
    <header className="top-appbar-shell fixed top-0 w-full z-50 bg-[#0e0e0f]/80 backdrop-blur-3xl shadow-[0_0_40px_rgba(138,43,226,0.08)]">
      <div className="flex justify-between items-center px-6 py-4 w-full">
        {/* Logo */}
        <div className="flex items-center gap-4">
          <Link to="/" className="text-2xl font-bold tracking-tighter text-white font-headline hover:scale-105 transition-transform duration-200">
            MusicRoom
          </Link>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-8 font-headline text-sm tracking-tight">
          {navItems.map((item) => (
            <Link
              key={`${item.to}-${item.label}`}
              to={item.to}
              className="app-nav-link text-on-surface-variant hover:text-primary hover:scale-105 transition-all duration-200"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Action Buttons */}
        <div className="flex items-center gap-4">
          <button 
            onClick={onQRClick}
            className="icon-action-btn text-on-surface-variant hover:text-primary hover:scale-105 transition-all duration-200"
            aria-label="QR Code"
          >
            <span className="material-symbols-outlined">qr_code_2</span>
          </button>
          <button 
            onClick={onProfileClick}
            className="icon-action-btn text-on-surface-variant hover:text-primary hover:scale-105 transition-all duration-200"
            aria-label="Profile"
          >
            <span className="material-symbols-outlined">account_circle</span>
          </button>
        </div>
      </div>
    </header>
  );
}
