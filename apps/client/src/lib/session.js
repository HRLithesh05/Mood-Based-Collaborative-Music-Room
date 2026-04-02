const KEY = "mood-room-session";

export function saveSession(session) {
  localStorage.setItem(KEY, JSON.stringify(session));
}

export function readSession() {
  const raw = localStorage.getItem(KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(KEY);
}
