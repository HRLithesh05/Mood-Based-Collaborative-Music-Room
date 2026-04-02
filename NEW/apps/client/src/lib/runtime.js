function trimTrailingSlash(value) {
  return String(value || "").replace(/\/$/, "");
}

export function apiBaseUrl() {
  const envUrl = trimTrailingSlash(import.meta.env.VITE_API_URL);
  if (envUrl) {
    return envUrl;
  }

  const host = window.location.hostname || "localhost";
  return `http://${host}:5000/api`;
}

export function socketBaseUrl() {
  const envUrl = trimTrailingSlash(import.meta.env.VITE_SOCKET_URL);
  if (envUrl) {
    return envUrl;
  }

  return apiBaseUrl().replace(/\/api$/, "");
}
