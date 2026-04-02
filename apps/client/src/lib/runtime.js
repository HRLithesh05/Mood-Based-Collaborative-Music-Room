function readWindowLocation() {
  if (typeof window === "undefined" || !window.location) {
    return null;
  }

  return window.location;
}

function normalizeOrigin(origin) {
  return String(origin || "").replace(/\/$/, "");
}

function isLoopbackHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function replaceLoopbackWithCurrentHost(urlString) {
  const location = readWindowLocation();
  const currentHost = location?.hostname || "";
  if (!currentHost || isLoopbackHost(currentHost)) {
    return urlString;
  }

  try {
    const parsed = new URL(urlString);
    if (!isLoopbackHost(parsed.hostname)) {
      return urlString;
    }

    parsed.hostname = currentHost;
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return urlString;
  }
}

export function resolvePublicAppOrigin() {
  const envOrigin = replaceLoopbackWithCurrentHost(
    normalizeOrigin(import.meta.env.VITE_PUBLIC_APP_URL),
  );
  if (envOrigin) {
    return envOrigin;
  }

  const location = readWindowLocation();
  if (!location) {
    return "http://localhost:5173";
  }

  if (isLoopbackHost(location.hostname)) {
    return "http://localhost:5173";
  }

  return normalizeOrigin(location.origin);
}

export function resolveApiBaseUrl() {
  const envApi = replaceLoopbackWithCurrentHost(
    normalizeOrigin(import.meta.env.VITE_API_URL),
  );
  if (envApi) {
    return envApi;
  }

  const location = readWindowLocation();
  const host = location?.hostname || "localhost";
  return `http://${host}:5000/api`;
}

export function resolveSocketBaseUrl() {
  const envSocket = normalizeOrigin(import.meta.env.VITE_SOCKET_URL);
  if (envSocket) {
    return envSocket;
  }

  return resolveApiBaseUrl().replace(/\/api\/?$/, "");
}
