export default function QueueList({ tracks = [], onVote, userVotes = {} }) {
  if (!tracks || tracks.length === 0) {
    return (
      <div className="glass-card rounded-xl p-8 border border-white/5 flex flex-col items-center justify-center min-h-[300px]">
        <span className="material-symbols-outlined text-6xl text-outline mb-4">queue_music</span>
        <p className="text-on-surface-variant">Queue is empty</p>
        <p className="text-on-surface-variant/60 text-sm mt-2">Add tracks to get started</p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-6 border border-white/5 max-h-[600px] overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-headline text-xl font-bold">Up Next</h3>
        <span className="text-on-surface-variant text-sm">{tracks.length} tracks</span>
      </div>

      <div className="space-y-3">
        {tracks.map((track, index) => {
          const trackVoteCount = track.voteScore || 0;
          const userVote = userVotes[track.id];

          return (
            <div
              key={track.id || index}
              className="flex items-center gap-4 p-3 rounded-lg bg-surface-container hover:bg-surface-container-high transition-colors group"
            >
              {/* Position Number */}
              <div className="flex-shrink-0 w-6 text-center">
                <span className="text-on-surface-variant font-bold text-sm">{index + 1}</span>
              </div>

              {/* Album Art */}
              <img
                src={track.albumArt || track.album?.images?.[2]?.url || 'https://via.placeholder.com/64'}
                alt={track.name}
                className="w-12 h-12 rounded object-cover flex-shrink-0"
              />

              {/* Track Info */}
              <div className="flex-grow min-w-0">
                <p className="font-medium text-sm truncate">{track.name}</p>
                <p className="text-xs text-on-surface-variant truncate">
                  {track.artists?.map(a => a.name).join(', ') || track.artist}
                </p>
                {track.moodTag && (
                  <span className="inline-block mt-1 px-2 py-0.5 bg-primary/20 text-primary text-[10px] rounded-full uppercase tracking-wider">
                    {track.moodTag}
                  </span>
                )}
              </div>

              {/* Voting Buttons */}
              <div className="flex flex-col items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => onVote?.(track.id, 'upvote')}
                  className={`w-8 h-8 rounded flex items-center justify-center transition-all ${
                    userVote === 'upvote'
                      ? 'bg-primary text-on-primary'
                      : 'hover:bg-surface-container-highest'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm">thumb_up</span>
                </button>
                <span className={`text-xs font-bold ${trackVoteCount > 0 ? 'text-primary' : trackVoteCount < 0 ? 'text-error' : 'text-on-surface-variant'}`}>
                  {trackVoteCount > 0 ? '+' : ''}{trackVoteCount}
                </span>
                <button
                  onClick={() => onVote?.(track.id, 'downvote')}
                  className={`w-8 h-8 rounded flex items-center justify-center transition-all ${
                    userVote === 'downvote'
                      ? 'bg-error text-on-error'
                      : 'hover:bg-surface-container-highest'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm">thumb_down</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
