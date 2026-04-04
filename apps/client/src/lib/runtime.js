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

function parseNonLoopbackOrigin(candidate) {
  const normalized = normalizeOrigin(candidate);
  if (!normalized) {
    return "";
  }

  try {
    const parsed = new URL(normalized);
    if (isLoopbackHost(parsed.hostname)) {
      return "";
    }
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return "";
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
  return normalizeOrigin(location.origin);
}

export function resolveApiBaseUrl() {
  const rawEnvApi = String(import.meta.env.VITE_API_URL || "").trim();
  if (rawEnvApi.startsWith("/")) {
    return rawEnvApi;
  }

  const envApi = replaceLoopbackWithCurrentHost(normalizeOrigin(rawEnvApi));
  if (envApi) {
    return envApi;
  }

  const location = readWindowLocation();
  const host = location?.hostname || "localhost";
  return `http://${host}:5000/api`;
}

export function resolveSocketBaseUrl() {
  const rawEnvSocket = String(import.meta.env.VITE_SOCKET_URL || "").trim();
  if (rawEnvSocket.startsWith("/")) {
    return rawEnvSocket;
  }

  const envSocket = normalizeOrigin(rawEnvSocket);
  if (envSocket) {
    return envSocket;
  }

  return resolveApiBaseUrl().replace(/\/api\/?$/, "");
}

let preferredNetworkOriginPromise = null;

export async function resolvePreferredNetworkOrigin() {
  const location = readWindowLocation();
  if (!location) {
    return "";
  }

  if (!isLoopbackHost(location.hostname)) {
    return normalizeOrigin(location.origin);
  }

  const configuredOrigin = parseNonLoopbackOrigin(import.meta.env.VITE_PUBLIC_APP_URL);
  if (configuredOrigin) {
    return configuredOrigin;
  }

  if (!preferredNetworkOriginPromise) {
    preferredNetworkOriginPromise = (async () => {
      try {
        const apiBaseUrl = resolveApiBaseUrl().replace(/\/$/, "");
        const response = await fetch(`${apiBaseUrl}/meta`, { method: "GET" });
        if (!response.ok) {
          return "";
        }

        const meta = await response.json();
        return parseNonLoopbackOrigin(meta?.lanOrigin || "");
      } catch {
        return "";
      }
    })();
  }

  return preferredNetworkOriginPromise;
}
