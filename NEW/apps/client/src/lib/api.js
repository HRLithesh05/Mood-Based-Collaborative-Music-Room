import axios from "axios";
import { readAuthToken, saveAuthBundle } from "./auth";
import { apiBaseUrl } from "./runtime";

const api = axios.create({
  baseURL: apiBaseUrl(),
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = readAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function createGuestSession(displayName) {
  const { data } = await api.post("/auth/guest", { displayName });
  saveAuthBundle(data);
  return data;
}

export async function getMe() {
  const { data } = await api.get("/auth/me");
  return data;
}

export async function createRoom(payload) {
  const { data } = await api.post("/rooms", payload);
  return data;
}

export async function joinRoom(payload) {
  const { data } = await api.post("/rooms/join", payload);
  return data;
}

export async function getRoom(roomId) {
  const { data } = await api.get(`/rooms/${roomId}`);
  return data;
}

export async function leaveRoom(roomId) {
  const { data } = await api.post(`/rooms/${roomId}/leave`, {});
  return data;
}

export async function submitMood(roomId, payload) {
  const { data } = await api.post(`/rooms/${roomId}/mood`, payload);
  return data;
}

export async function getCurrentTrack(roomId) {
  const { data } = await api.get(`/music/${roomId}/current-track`);
  return data;
}

export async function playRoom(roomId, trackId) {
  const payload = trackId ? { trackId } : {};
  const { data } = await api.post(`/music/${roomId}/play`, payload);
  return data;
}

export async function pauseRoom(roomId) {
  const { data } = await api.post(`/music/${roomId}/pause`, {});
  return data;
}

export async function playNextRoomTrack(roomId) {
  const { data } = await api.post(`/music/${roomId}/next`, {});
  return data;
}

export async function setRoomVolume(roomId, volume) {
  const { data } = await api.post(`/music/${roomId}/volume`, { volume });
  return data;
}

export async function voteRoomTrack(roomId, payload) {
  const { data } = await api.post(`/music/${roomId}/vote`, payload);
  return data;
}

export async function addTrackToRoomQueue(roomId, strategy = "mood", count = 3) {
  const { data } = await api.post(`/music/${roomId}/queue/add`, { strategy, count });
  return data;
}

export async function addTrackToRoomQueueByQuery(roomId, query) {
  const { data } = await api.post(`/music/${roomId}/queue/add-search`, { query });
  return data;
}

export async function addTrackToRoomQueueByLink(roomId, spotifyUrl) {
  const { data } = await api.post(`/music/${roomId}/queue/add-link`, { spotifyUrl });
  return data;
}
