import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { TopAppBar, BottomNavBar, QRCodeModal } from '../components/shared';
import { NowPlaying, PlaybackControls, QueueList, ParticipantsList } from '../components/music';
import { useRoomState } from '../hooks';
import {
  getCurrentTrack,
  registerHostDevice,
  playRoom,
  pauseRoom,
  setRoomVolume,
  playNextRoomTrack,
  voteRoomTrack,
  addTrackToRoomQueue,
  addTrackToRoomQueueByQuery,
  addTrackToRoomQueueByLink,
  leaveRoom,
} from '../lib/api';
import { readSession, clearSession } from '../lib/session';

export default function MusicRoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const session = readSession();

  const { room, queue, participants, currentTrack: roomCurrentTrack, isHost, loading, error } = useRoomState(roomId);

  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(50);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [userVotes, setUserVotes] = useState({});
  const [showQRModal, setShowQRModal] = useState(false);
  const [showAddTrackModal, setShowAddTrackModal] = useState(false);
  const [addTrackMode, setAddTrackMode] = useState('mood'); // 'mood' | 'search' | 'link'
  const [addTrackInput, setAddTrackInput] = useState('');
  const [addTrackLoading, setAddTrackLoading] = useState(false);
  const [localError, setLocalError] = useState('');

  const deviceIdRef = useRef(null);
  const progressIntervalRef = useRef(null);

  // Fetch current track on mount and when room updates
  useEffect(() => {
    if (!roomId) return;

    const fetchCurrentTrack = async () => {
      try {
        const response = await getCurrentTrack(roomId);
        setCurrentTrack(response.track);
        setIsPlaying(response.isPlaying || false);
        setProgress(response.progress || 0);
        setDuration(response.duration || 0);
      } catch (err) {
        console.error('Failed to fetch current track:', err);
      }
    };

    fetchCurrentTrack();
    const interval = setInterval(fetchCurrentTrack, 10000); // Poll every 10s

    return () => clearInterval(interval);
  }, [roomId, roomCurrentTrack]);

  // Register host device on mount
  useEffect(() => {
    if (!isHost || !roomId) return;

    const registerDevice = async () => {
      try {
        // Try to get device ID from Spotify Web Playback SDK or localStorage
        const deviceId = localStorage.getItem('spotify-device-id') || 'web-player';
        deviceIdRef.current = deviceId;
        
        await registerHostDevice(roomId, deviceId);
      } catch (err) {
        console.error('Failed to register device:', err);
      }
    };

    registerDevice();
  }, [isHost, roomId]);

  // Play/Pause handler
  const handlePlayPause = async () => {
    if (!isHost || !roomId) return;

    try {
      if (isPlaying) {
        await pauseRoom(roomId);
        setIsPlaying(false);
      } else {
        const trackId = currentTrack?.id || queue[0]?.id;
        if (trackId) {
          await playRoom(roomId, trackId, deviceIdRef.current || 'web-player');
          setIsPlaying(true);
        }
      }
    } catch (err) {
      setLocalError(err?.response?.data?.message || 'Playback control failed');
    }
  };

  // Skip handler
  const handleSkip = async () => {
    if (!isHost || !roomId) return;

    try {
      await playNextRoomTrack(roomId);
    } catch (err) {
      setLocalError(err?.response?.data?.message || 'Skip failed');
    }
  };

  // Volume change handler (debounced)
  const volumeTimeoutRef = useRef(null);
  const handleVolumeChange = useCallback((newVolume) => {
    setVolume(newVolume);

    if (volumeTimeoutRef.current) {
      clearTimeout(volumeTimeoutRef.current);
    }

    volumeTimeoutRef.current = setTimeout(async () => {
      if (!isHost || !roomId) return;
      
      try {
        await setRoomVolume(roomId, newVolume);
      } catch (err) {
        console.error('Volume change failed:', err);
      }
    }, 500);
  }, [isHost, roomId]);

  // Vote handler
  const handleVote = async (trackId, voteType) => {
    if (!roomId) return;

    try {
      await voteRoomTrack(roomId, { trackId, voteType });
      
      // Optimistic update
      setUserVotes((prev) => ({ ...prev, [trackId]: voteType }));
    } catch (err) {
      setLocalError(err?.response?.data?.message || 'Vote failed');
    }
  };

  // Add track handlers
  const handleAddTrack = async () => {
    if (!roomId || !addTrackInput.trim()) {
      setLocalError('Please enter a value');
      return;
    }

    setAddTrackLoading(true);
    setLocalError('');

    try {
      if (addTrackMode === 'mood') {
        await addTrackToRoomQueue(roomId, 'mood', 5);
      } else if (addTrackMode === 'search') {
        await addTrackToRoomQueueByQuery(roomId, addTrackInput.trim());
      } else if (addTrackMode === 'link') {
        await addTrackToRoomQueueByLink(roomId, addTrackInput.trim());
      }

      setShowAddTrackModal(false);
      setAddTrackInput('');
    } catch (err) {
      setLocalError(err?.response?.data?.message || 'Failed to add track');
    } finally {
      setAddTrackLoading(false);
    }
  };

  // Leave room handler
  const handleLeaveRoom = async () => {
    if (!roomId || !session?.userName) return;

    try {
      await leaveRoom(roomId, { userId: session.userName });
      clearSession();
      navigate('/join-create');
    } catch (err) {
      console.error('Leave room failed:', err);
      navigate('/join-create');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-on-surface-variant">Loading room...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <span className="material-symbols-outlined text-6xl text-error mb-4">error</span>
          <h2 className="text-2xl font-headline font-bold mb-2">Room Not Found</h2>
          <p className="text-on-surface-variant mb-6">{error}</p>
          <button
            onClick={() => navigate('/join-create')}
            className="px-8 py-3 bg-gradient-to-r from-primary to-primary-container text-on-primary-container font-headline font-bold rounded-full hover:scale-105 transition-all"
          >
            Back to Rooms
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell music-room-page bg-background text-on-surface font-body selection:bg-primary/30 min-h-screen">
      {/* Top App Bar */}
      <TopAppBar 
        onQRClick={() => setShowQRModal(true)}
        onProfileClick={() => navigate('/login')}
      />

      <main className="pt-24 pb-32 px-6 max-w-[1600px] mx-auto">
        {/* Room Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="font-headline text-3xl md:text-5xl font-extrabold tracking-tight mb-2">
              {room?.name || 'Music Room'}
            </h1>
            <div className="flex items-center gap-4 text-on-surface-variant text-sm">
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-sm">people</span>
                {participants.length} listening
              </span>
              <span className="flex items-center gap-1 capitalize">
                <span className="material-symbols-outlined text-sm">auto_awesome</span>
                {room?.theme || 'vibe'}
              </span>
            </div>
          </div>
          <button
            onClick={handleLeaveRoom}
            className="px-6 py-3 bg-surface-container-highest text-error border border-error/30 font-headline font-bold rounded-full hover:bg-error/10 transition-all"
          >
            Leave Room
          </button>
        </div>

        {/* Error Display */}
        {localError && (
          <div className="mb-6 glass-card p-4 rounded-lg border border-error/50 bg-error/10">
            <p className="text-error text-sm">{localError}</p>
          </div>
        )}

        {/* Main Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Sidebar - Queue (Desktop) */}
          <div className="hidden lg:block lg:col-span-3">
            <QueueList tracks={queue} onVote={handleVote} userVotes={userVotes} />
          </div>

          {/* Center - Now Playing & Controls */}
          <div className="lg:col-span-6 space-y-6">
            <NowPlaying
              track={currentTrack}
              isPlaying={isPlaying}
              progress={progress}
              duration={duration}
            />

            <PlaybackControls
              isPlaying={isPlaying}
              isHost={isHost}
              volume={volume}
              onPlayPause={handlePlayPause}
              onSkip={handleSkip}
              onVolumeChange={handleVolumeChange}
            />

            {/* Mobile Queue */}
            <div className="lg:hidden">
              <QueueList tracks={queue} onVote={handleVote} userVotes={userVotes} />
            </div>
          </div>

          {/* Right Sidebar - Participants */}
          <div className="lg:col-span-3">
            <ParticipantsList participants={participants} hostUserId={room?.hostUserId} />
          </div>
        </div>
      </main>

      {/* Floating Action Button - Add Track */}
      <button
        onClick={() => setShowAddTrackModal(true)}
        className="fixed bottom-24 md:bottom-8 right-6 w-14 h-14 md:w-16 md:h-16 bg-gradient-to-r from-secondary to-secondary-dim rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-all flex items-center justify-center z-40"
      >
        <span className="material-symbols-outlined text-3xl text-on-secondary">add</span>
      </button>

      {/* Bottom Navigation */}
      <BottomNavBar activeTab="player" />

      {/* QR Code Modal */}
      <QRCodeModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        roomCode={room?.code || 'ROOM'}
        roomUrl={`${window.location.origin}/join?code=${room?.code || 'ROOM'}`}
      />

      {/* Add Track Modal */}
      {showAddTrackModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-6"
          onClick={() => setShowAddTrackModal(false)}
        >
          <div
            className="glass-card p-8 rounded-xl max-w-md w-full border border-secondary/20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-headline text-2xl font-bold">Add Track</h3>
              <button
                onClick={() => setShowAddTrackModal(false)}
                className="text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Mode Selection */}
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setAddTrackMode('mood')}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all ${
                  addTrackMode === 'mood'
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container hover:bg-surface-container-high'
                }`}
              >
                By Mood
              </button>
              <button
                onClick={() => setAddTrackMode('search')}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all ${
                  addTrackMode === 'search'
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container hover:bg-surface-container-high'
                }`}
              >
                Search
              </button>
              <button
                onClick={() => setAddTrackMode('link')}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all ${
                  addTrackMode === 'link'
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container hover:bg-surface-container-high'
                }`}
              >
                Link
              </button>
            </div>

            {/* Input Field */}
            {addTrackMode === 'mood' ? (
              <div className="mb-6">
                <p className="text-on-surface-variant text-sm mb-4">
                  AI will add tracks based on the current room mood
                </p>
              </div>
            ) : (
              <input
                type="text"
                value={addTrackInput}
                onChange={(e) => setAddTrackInput(e.target.value)}
                placeholder={addTrackMode === 'search' ? 'Search for a track...' : 'Paste Spotify URL...'}
                className="w-full bg-surface-container-highest border-0 border-b-2 border-transparent focus:border-secondary focus:ring-0 py-3 px-4 rounded-lg mb-6"
              />
            )}

            {/* Submit Button */}
            <button
              onClick={handleAddTrack}
              disabled={addTrackLoading || (addTrackMode !== 'mood' && !addTrackInput.trim())}
              className="w-full bg-gradient-to-r from-secondary to-secondary-dim text-on-secondary font-headline font-bold py-4 rounded-full hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {addTrackLoading ? 'Adding...' : 'Add to Queue'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
