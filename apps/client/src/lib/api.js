import axios from "axios";
import {
  clearAuth,
  readAuthToken,
  readRefreshToken,
  saveAuthBundle,
} from "./auth";
import { resolveApiBaseUrl } from "./runtime";

const API_BASE_URL = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = readAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

let refreshRequest = null;

async function refreshAccessToken() {
  const refreshToken = readRefreshToken();
  if (!refreshToken) {
    throw new Error("Refresh token missing");
  }

  if (!refreshRequest) {
    refreshRequest = axios
      .post(`${API_BASE_URL}/auth/refresh`, { refreshToken }, { timeout: 10000 })
      .then((response) => {
        saveAuthBundle(response.data);
        return response.data.accessToken;
      })
      .finally(() => {
        refreshRequest = null;
      });
  }

  return refreshRequest;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;

    if (!originalRequest || status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    if (String(originalRequest.url || "").includes("/auth/refresh")) {
      clearAuth();
      return Promise.reject(error);
    }

    try {
      originalRequest._retry = true;
      const nextAccessToken = await refreshAccessToken();
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
      return api(originalRequest);
    } catch {
      clearAuth();
      return Promise.reject(error);
    }
  },
);

export async function registerWithPassword(payload) {
  const { data } = await api.post("/auth/register", payload);
  return data;
}

export async function loginWithPassword(payload) {
  const { data } = await api.post("/auth/login", payload);
  saveAuthBundle(data);
  return data;
}

export async function createGuestSession(displayName) {
  const { data } = await api.post("/auth/guest", { displayName });
  saveAuthBundle(data);
  return data;
}

export async function logout() {
  try {
    await api.post("/auth/logout", {});
  } finally {
    clearAuth();
  }
}

export async function getMe() {
  const { data } = await api.get("/auth/me");
  return data;
}

export async function getSpotifyToken() {
  const { data } = await api.get("/auth/spotify-token");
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

export async function leaveRoom(roomId, payload) {
  const { data } = await api.post(`/rooms/${roomId}/leave`, payload);
  return data;
}

export async function updateRoomSettings(roomId, payload) {
  const { data } = await api.patch(`/rooms/${roomId}/settings`, payload);
  return data;
}

export async function submitMood(roomId, payload) {
  const { data } = await api.post(`/rooms/${roomId}/mood`, payload);
  return data;
}

export async function classifyMood(payload) {
  const { data } = await api.post("/rooms/mood/classify", payload);
  return data;
}

export async function getCurrentTrack(roomId) {
  const { data } = await api.get(`/music/${roomId}/current-track`);
  return data;
}

export async function registerHostDevice(roomId, deviceId) {
  const { data } = await api.post(`/music/${roomId}/host-device`, { deviceId });
  return data;
}

export async function playRoom(roomId, trackId, deviceId) {
  const payload = {};
  if (trackId) {
    payload.trackId = trackId;
  }
  if (deviceId) {
    payload.deviceId = deviceId;
  }

  const { data } = await api.post(`/music/${roomId}/play`, payload);
  return data;
}

export async function pauseRoom(roomId) {
  const { data } = await api.post(`/music/${roomId}/pause`, {});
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

export async function addTrackToRoomQueue(roomId, strategy = "auto", count, languagePlan, options = {}) {
  const payload = { strategy };
  if (Number.isFinite(count)) {
    payload.count = Math.max(1, Math.floor(Number(count)));
  }

  if (languagePlan) {
    payload.languagePlan = languagePlan;
  }

  if (options?.instant) {
    payload.instant = true;
  }

  const requestTimeout = Number.isFinite(options?.timeoutMs)
    ? Math.max(2000, Math.floor(Number(options.timeoutMs)))
    : 30000;

  try {
    const { data } = await api.post(`/music/${roomId}/queue/add`, payload, {
      timeout: requestTimeout,
    });
    return data;
  } catch (error) {
    const timedOut = String(error?.code || "").toUpperCase() === "ECONNABORTED"
      || /timeout/i.test(String(error?.message || ""));
    const isSingleMoodAdd = strategy === "mood" && Number(payload.count || 0) <= 1;
    const canRetryInstant = !options?.instant && isSingleMoodAdd;

    if (!timedOut || !canRetryInstant) {
      throw error;
    }

    const { data } = await api.post(
      `/music/${roomId}/queue/add`,
      {
        ...payload,
        instant: true,
      },
      {
        timeout: 8000,
      },
    );

    return data;
  }
}

export async function addTrackToRoomQueueByQuery(roomId, query) {
  const { data } = await api.post(`/music/${roomId}/queue/add-search`, { query });
  return data;
}

export async function addTrackToRoomQueueByLink(roomId, spotifyUrl) {
  const { data } = await api.post(`/music/${roomId}/queue/add-link`, { spotifyUrl });
  return data;
}

export async function removeTrackFromRoomQueue(roomId, trackId) {
  const { data } = await api.delete(`/music/${roomId}/queue/${encodeURIComponent(trackId)}`);
  return data;
}

export async function playNextRoomTrack(roomId) {
  const { data } = await api.post(`/music/${roomId}/next`, {});
  return data;
}
