const TOKEN_KEY = "mood-room-new-token";
const USER_KEY = "mood-room-new-user";

export function saveAuthBundle(bundle) {
  if (bundle?.accessToken) {
    localStorage.setItem(TOKEN_KEY, bundle.accessToken);
  }
  if (bundle?.user) {
    localStorage.setItem(USER_KEY, JSON.stringify(bundle.user));
  }
}

export function readAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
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
  localStorage.removeItem(USER_KEY);
}

export function isAuthenticated() {
  return Boolean(readAuthToken());
}
