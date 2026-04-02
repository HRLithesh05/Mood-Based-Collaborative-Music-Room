import { io } from "socket.io-client";
import { readAuthToken } from "./auth";
import { socketBaseUrl } from "./runtime";

let socket;

export function getSocket() {
  if (!socket) {
    socket = io(socketBaseUrl(), {
      transports: ["websocket", "polling"],
      auth: {
        token: readAuthToken(),
      },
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
