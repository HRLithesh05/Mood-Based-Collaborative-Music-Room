export default function PlaybackControls({
  isPlaying,
  isHost,
  volume = 50,
  onPlayPause,
  onSkip,
  onVolumeChange,
  disabled = false,
}) {
  return (
    <div className="glass-card rounded-xl p-6 border border-white/5 flex flex-col gap-6">
      {/* Main Controls */}
      <div className="flex items-center justify-center gap-4">
        {/* Play/Pause Button */}
        <button
          onClick={onPlayPause}
          disabled={disabled || !isHost}
          className="w-16 h-16 rounded-full bg-gradient-to-r from-primary to-primary-container flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-lg shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-3xl text-on-primary-container" style={{ fontVariationSettings: "'FILL' 1" }}>
            {isPlaying ? 'pause' : 'play_arrow'}
          </span>
        </button>

        {/* Skip Button */}
        <button
          onClick={onSkip}
          disabled={disabled || !isHost}
          className="w-12 h-12 rounded-full bg-surface-container-highest flex items-center justify-center hover:bg-surface-container-high hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-2xl">skip_next</span>
        </button>
      </div>

      {/* Volume Control */}
      {isHost && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span className="material-symbols-outlined text-sm">volume_up</span>
            <span>{volume}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={volume}
            onChange={(e) => onVolumeChange?.(parseInt(e.target.value, 10))}
            disabled={disabled}
            className="w-full h-2 bg-surface-container-highest rounded-full appearance-none cursor-pointer 
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 
              [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary 
              [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:shadow-lg
              [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full 
              [&::-moz-range-thumb]:bg-primary [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:cursor-pointer
              disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>
      )}

      {!isHost && (
        <p className="text-xs text-on-surface-variant/60 text-center">
          Only the host can control playback
        </p>
      )}
    </div>
  );
}
