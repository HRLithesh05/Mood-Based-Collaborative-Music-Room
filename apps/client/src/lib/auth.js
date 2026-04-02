import { resolveApiBaseUrl } from "./runtime";

const TOKEN_KEY = "mood-room-auth-token";
const REFRESH_TOKEN_KEY = "mood-room-refresh-token";
const USER_KEY = "mood-room-auth-user";

function getApiBase() {
  return resolveApiBaseUrl();
}

export function getSpotifyLoginUrl() {
  return `${getApiBase()}/auth/spotify/login`;
}

export function saveAuthToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function saveRefreshToken(token) {
  localStorage.setItem(REFRESH_TOKEN_KEY, token);
}

export function readAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function readRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function saveAuthUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function readAuthUser() {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function isAuthenticated() {
  return Boolean(readAuthToken());
}

export function saveAuthBundle(bundle) {
  if (bundle?.accessToken) {
    saveAuthToken(bundle.accessToken);
  }

  if (bundle?.refreshToken) {
    saveRefreshToken(bundle.refreshToken);
  }

  if (bundle?.user) {
    saveAuthUser(bundle.user);
  }
}
