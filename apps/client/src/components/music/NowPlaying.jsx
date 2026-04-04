import { useState, useEffect } from 'react';

export default function NowPlaying({ track, isPlaying, progress = 0, duration = 0 }) {
  const [currentProgress, setCurrentProgress] = useState(progress);

  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setCurrentProgress((prev) => {
        if (prev >= duration) return duration;
        return prev + 1000;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, duration]);

  useEffect(() => {
    setCurrentProgress(progress);
  }, [progress]);

  const formatTime = (ms) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const progressPercent = duration > 0 ? (currentProgress / duration) * 100 : 0;

  if (!track) {
    return (
      <div className="glass-card rounded-xl p-8 border border-white/5 flex flex-col items-center justify-center min-h-[400px]">
        <span className="material-symbols-outlined text-6xl text-outline mb-4">music_note</span>
        <p className="text-on-surface-variant text-lg">No track playing</p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-8 border border-white/5 glow-primary">
      {/* Album Art */}
      <div className="relative mb-6 group">
        <img
          src={track.albumArt || track.album?.images?.[0]?.url || 'https://via.placeholder.com/400'}
          alt={`${track.name} album art`}
          className="w-full aspect-square object-cover rounded-lg shadow-2xl"
        />
        {isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
            <div className="flex gap-1">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="w-1 bg-primary rounded-full animate-pulse"
                  style={{
                    height: `${20 + Math.random() * 40}px`,
                    animationDelay: `${i * 0.1}s`,
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Track Info */}
      <div className="mb-6">
        <h3 className="font-headline text-2xl font-bold text-white mb-2 truncate">
          {track.name}
        </h3>
        <p className="text-on-surface-variant text-lg truncate">
          {track.artists?.map(a => a.name).join(', ') || track.artist}
        </p>
        <p className="text-on-surface-variant/60 text-sm mt-1 truncate">
          {track.album?.name || track.albumName}
        </p>
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="w-full bg-surface-container-highest rounded-full h-2 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-primary to-secondary transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-on-surface-variant">
          <span>{formatTime(currentProgress)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  );
}
