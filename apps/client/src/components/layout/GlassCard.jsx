export default function GlassCard({ 
  children, 
  className = '', 
  glow = 'none', // 'none' | 'primary' | 'secondary'
  onClick 
}) {
  const glowClasses = {
    none: '',
    primary: 'glow-primary',
    secondary: 'glow-secondary',
  };

  return (
    <div 
      className={`glass-card rounded-xl border border-white/5 ${glowClasses[glow]} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
}
