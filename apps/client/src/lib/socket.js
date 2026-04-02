import { io } from "socket.io-client";
import { resolveSocketBaseUrl } from "./runtime";

let socket;

function resolveSocketUrl() {
  return resolveSocketBaseUrl();
}

export function getSocket() {
  if (!socket) {
    socket = io(resolveSocketUrl(), {
      transports: ["websocket", "polling"],
    });
  }

  return socket;
}

export function closeSocket() {
  if (socket) {
    socket.disconnect();
    socket = undefined;
  }
}
