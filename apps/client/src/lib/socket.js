import { io } from "socket.io-client";
import { resolveSocketBaseUrl } from "./runtime";

let socket;

function getSocketOptions() {
  const isDev = Boolean(import.meta.env?.DEV);

  // In Vite dev + proxy mode, websocket upgrades can intermittently reset.
  // Polling-only in dev keeps realtime events stable without ws proxy ECONNRESET noise.
  if (isDev) {
    return {
      transports: ["polling"],
      upgrade: false,
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
      timeout: 15000,
    };
  }

  return {
    transports: ["websocket", "polling"],
    upgrade: true,
    reconnection: true,
    reconnectionDelay: 800,
    reconnectionDelayMax: 4000,
    timeout: 15000,
  };
}

function resolveSocketUrl() {
  return resolveSocketBaseUrl();
}

export function getSocket() {
  if (!socket) {
    socket = io(resolveSocketUrl(), getSocketOptions());
  }

  return socket;
}

export function closeSocket() {
  if (socket) {
    socket.disconnect();
    socket = undefined;
  }
}
