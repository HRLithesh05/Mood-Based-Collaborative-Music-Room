export default function ParticipantsList({ participants = [], hostUserId }) {
  if (!participants || participants.length === 0) {
    return (
      <div className="glass-card rounded-xl p-6 border border-white/5">
        <h3 className="font-headline text-xl font-bold mb-4">Participants</h3>
        <p className="text-on-surface-variant text-sm">No participants yet</p>
      </div>
    );
  }

  const getInitials = (name) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="glass-card rounded-xl p-6 border border-white/5">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-headline text-xl font-bold">Participants</h3>
        <span className="text-on-surface-variant text-sm">{participants.length}</span>
      </div>

      <div className="space-y-3 max-h-[400px] overflow-y-auto">
        {participants.map((participant) => {
          const isHost = participant.userId === hostUserId;
          const isOnline = participant.isOnline !== false;

          return (
            <div
              key={participant.userId || participant.userName}
              className="flex items-center gap-3 p-3 rounded-lg bg-surface-container hover:bg-surface-container-high transition-colors"
            >
              {/* Avatar */}
              <div className="relative flex-shrink-0">
                {participant.avatarUrl ? (
                  <img
                    src={participant.avatarUrl}
                    alt={participant.userName}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                    <span className="text-primary text-sm font-bold">
                      {getInitials(participant.userName || participant.displayName || 'U')}
                    </span>
                  </div>
                )}
                {/* Online Status Indicator */}
                <div
                  className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-surface ${
                    isOnline ? 'bg-secondary' : 'bg-outline'
                  }`}
                />
              </div>

              {/* User Info */}
              <div className="flex-grow min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sm truncate">
                    {participant.userName || participant.displayName}
                  </p>
                  {isHost && (
                    <span className="px-2 py-0.5 bg-primary/20 text-primary text-[10px] rounded-full uppercase tracking-wider font-bold">
                      Host
                    </span>
                  )}
                </div>
                {participant.currentMood && (
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-xs">
                      {participant.currentMood === 'happy' && '😊'}
                      {participant.currentMood === 'chill' && '😌'}
                      {participant.currentMood === 'sad' && '🌊'}
                      {participant.currentMood === 'hype' && '🔥'}
                      {participant.currentMood === 'focused' && '🧠'}
                    </span>
                    <span className="text-xs text-on-surface-variant capitalize">
                      {participant.currentMood}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
