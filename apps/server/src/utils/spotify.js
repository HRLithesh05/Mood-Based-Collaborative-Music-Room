import { User } from "../models/User.js";

const SPOTIFY_ACCOUNTS_BASE = "https://accounts.spotify.com";
const DEFAULT_EXPIRES_IN_SECONDS = 3600;

function getSpotifyOAuthConfig() {
  return {
    clientId: process.env.SPOTIFY_CLIENT_ID,
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
  };
}

async function refreshSpotifyAccessToken(refreshToken) {
  const { clientId, clientSecret } = getSpotifyOAuthConfig();
  if (!clientId || !clientSecret) {
    throw new Error("Spotify OAuth configuration missing");
  }

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });

  const response = await fetch(`${SPOTIFY_ACCOUNTS_BASE}/api/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
    },
    body,
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Spotify refresh failed: ${detail}`);
  }

  return response.json();
}

function mapSession(user) {
  return {
    accessToken: user.spotifyAccessToken || "",
    refreshToken: user.spotifyRefreshToken || "",
    expiresAt: Number(user.spotifyTokenExpiresAt) || 0,
    spotifyProduct: user.spotifyProduct || "",
  };
}

export async function ensureFreshSpotifySessionForUser(
  userId,
  { minValidityMs = 60_000, forceRefresh = false } = {},
) {
  let user = null;
  try {
    user = await User.findById(userId);
  } catch {
    return { ok: false, reason: "user_not_found" };
  }

  if (!user) {
    return { ok: false, reason: "user_not_found" };
  }

  if (!user.spotifyId) {
    return { ok: false, reason: "spotify_not_linked" };
  }

  const current = mapSession(user);
  const remainingMs = current.expiresAt - Date.now();
  const hasValidToken = Boolean(current.accessToken) && remainingMs > minValidityMs;

  if (!forceRefresh && hasValidToken) {
    return {
      ok: true,
      refreshed: false,
      user,
      ...current,
    };
  }

  if (!current.refreshToken) {
    return { ok: false, reason: "spotify_refresh_token_missing" };
  }

  const refreshed = await refreshSpotifyAccessToken(current.refreshToken);
  user.spotifyAccessToken = refreshed.access_token || "";
  if (refreshed.refresh_token) {
    user.spotifyRefreshToken = refreshed.refresh_token;
  }
  user.spotifyTokenExpiresAt =
    Date.now() + (Number(refreshed.expires_in) || DEFAULT_EXPIRES_IN_SECONDS) * 1000;
  await user.save();

  const next = mapSession(user);
  return {
    ok: true,
    refreshed: true,
    user,
    ...next,
  };
}