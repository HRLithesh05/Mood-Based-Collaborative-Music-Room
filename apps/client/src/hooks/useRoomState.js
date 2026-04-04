import { useState, useEffect, useRef } from 'react';
import { getRoom } from '../lib/api';
import { getSocket } from '../lib/socket';
import { SOCKET_EVENTS } from '@moodroom/shared';

function normalizeParticipants(participants) {
  if (Array.isArray(participants)) {
    return participants;
  }

  if (participants && typeof participants === 'object') {
    return Object.values(participants);
  }

  return [];
}

function readAuthUserId() {
  try {
    const raw = localStorage.getItem('mood-room-auth-user');
    if (!raw) {
      return '';
    }

    const parsed = JSON.parse(raw);
    return String(parsed?.id || '').trim();
  } catch {
    return '';
  }
}

export function useRoomState(roomId) {
  const [room, setRoom] = useState(null);
  const [queue, setQueue] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isHost, setIsHost] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!roomId) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    const fetchRoomData = async () => {
      try {
        setLoading(true);
        const response = await getRoom(roomId);
        
        if (isMounted) {
          setRoom(response.room);
          setQueue(response.room.queue || []);
          setParticipants(normalizeParticipants(response.room.participants));
          setCurrentTrack(response.room.playback?.currentTrack || null);
          
          // Determine if current user is host
          const userId = readAuthUserId();
          setIsHost(Boolean(userId) && response.room.hostUserId === userId);
          
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError(err?.response?.data?.message || 'Failed to load room');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchRoomData();

    // Setup Socket.io
    const socket = getSocket();
    socketRef.current = socket;

    // Join room
    socket.emit(SOCKET_EVENTS.ROOM_JOIN, { roomId });

    // Listen for room state updates
    socket.on(SOCKET_EVENTS.ROOM_STATE, (data) => {
      if (isMounted) {
        setRoom(data.room);
        setQueue(data.room?.queue || []);
        setParticipants(normalizeParticipants(data.room?.participants));
        setCurrentTrack(data.room?.playback?.currentTrack || null);
      }
    });

    // Listen for queue updates
    socket.on(SOCKET_EVENTS.QUEUE_UPDATED, (data) => {
      if (isMounted) {
        setQueue(data.queue || []);
      }
    });

    // Listen for presence updates
    socket.on(SOCKET_EVENTS.PRESENCE_UPDATED, (data) => {
      if (isMounted) {
        setParticipants(normalizeParticipants(data.participants));
      }
    });

    return () => {
      isMounted = false;
      if (socketRef.current) {
        socketRef.current.emit(SOCKET_EVENTS.ROOM_LEAVE, { roomId });
        socketRef.current.off(SOCKET_EVENTS.ROOM_STATE);
        socketRef.current.off(SOCKET_EVENTS.QUEUE_UPDATED);
        socketRef.current.off(SOCKET_EVENTS.PRESENCE_UPDATED);
      }
    };
  }, [roomId]);

  return {
    room,
    queue,
    participants,
    currentTrack,
    isHost,
    loading,
    error,
    refetch: () => {
      setLoading(true);
      getRoom(roomId)
        .then((response) => {
          setRoom(response.room);
          setQueue(response.room.queue || []);
          setParticipants(normalizeParticipants(response.room.participants));
          setCurrentTrack(response.room.playback?.currentTrack || null);
          setError(null);
        })
        .catch((err) => {
          setError(err?.response?.data?.message || 'Failed to load room');
        })
        .finally(() => {
          setLoading(false);
        });
    },
  };
}
