const KEY = "mood-room-session";
const PENDING_JOIN_KEY = "mood-room-pending-join";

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

export function savePendingJoin(pendingJoin) {
  localStorage.setItem(PENDING_JOIN_KEY, JSON.stringify(pendingJoin));
}

export function readPendingJoin() {
  const raw = localStorage.getItem(PENDING_JOIN_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearPendingJoin() {
  localStorage.removeItem(PENDING_JOIN_KEY);
}
