import { useEffect, useState } from "react";
import { SOCKET_EVENTS } from "@new/shared";
import { getRoom } from "../lib/api";
import { getSocket } from "../lib/socket";

export function useRoomState(roomId) {
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!roomId) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;
    const socket = getSocket();

    async function loadRoom() {
      try {
        setLoading(true);
        const response = await getRoom(roomId);
        if (mounted) {
          setRoom(response.room);
          setError("");
        }
      } catch (err) {
        if (mounted) {
          setError(err?.response?.data?.message || "Failed to load room");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadRoom();

    socket.emit(SOCKET_EVENTS.ROOM_JOIN, { roomId });

    const onRoomState = (payload) => {
      if (!mounted || payload?.room?.id !== roomId) {
        return;
      }
      setRoom(payload.room);
      setError("");
    };

    socket.on(SOCKET_EVENTS.ROOM_STATE, onRoomState);

    return () => {
      mounted = false;
      socket.emit(SOCKET_EVENTS.ROOM_LEAVE, { roomId });
      socket.off(SOCKET_EVENTS.ROOM_STATE, onRoomState);
    };
  }, [roomId]);

  return {
    room,
    loading,
    error,
  };
}
