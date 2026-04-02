export default function MoodCard({ 
  emoji, 
  label, 
  isActive = false, 
  onClick 
}) {
  return (
    <button
      onClick={onClick}
      className={`group flex flex-col items-center justify-center p-8 rounded-xl transition-all duration-300 border ${
        isActive
          ? 'bg-surface-container-highest border-secondary/40 shadow-[0_0_30px_rgba(0,244,254,0.1)] relative overflow-hidden'
          : 'bg-surface-container border-transparent hover:bg-surface-container-highest hover:border-primary/20'
      }`}
    >
      {isActive && (
        <div className="absolute inset-0 bg-secondary/5"></div>
      )}
      <span 
        className={`text-4xl mb-4 relative z-10 transition-transform duration-300 ${
          isActive ? '' : 'group-hover:scale-125'
        }`}
      >
        {emoji}
      </span>
      <span 
        className={`font-label text-xs tracking-widest uppercase relative z-10 ${
          isActive 
            ? 'text-secondary font-bold' 
            : 'text-on-surface-variant group-hover:text-primary'
        }`}
      >
        {label}
      </span>
    </button>
  );
}
