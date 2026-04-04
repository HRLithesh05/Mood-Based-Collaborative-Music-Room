export default function RoomThemeCard({ 
  theme, 
  icon, 
  label, 
  imageUrl, 
  imageAlt,
  isSelected = false, 
  onClick 
}) {
  return (
    <button
      onClick={onClick}
      className={`relative overflow-hidden group rounded-lg aspect-video p-4 flex flex-col justify-end text-left transition-all ${
        isSelected
          ? 'border-2 border-primary ring-4 ring-primary/20'
          : 'border border-white/5 hover:border-primary/50'
      }`}
    >
      {/* Background Image */}
      <img 
        className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-110 transition-transform duration-500"
        src={imageUrl}
        alt={imageAlt}
      />
      
      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
      
      {/* Content */}
      <div className="relative z-10">
        <span className="material-symbols-outlined text-primary mb-1">
          {icon}
        </span>
        <p className="font-headline font-bold text-lg capitalize">
          {label}
        </p>
      </div>
    </button>
  );
}
