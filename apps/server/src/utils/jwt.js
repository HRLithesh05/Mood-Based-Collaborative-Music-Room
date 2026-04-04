import jwt from "jsonwebtoken";

const DEFAULT_EXPIRY = "7d";
const DEFAULT_REFRESH_EXPIRY = "30d";

function getJwtSecret() {
  return process.env.JWT_SECRET || "mood-room-dev-secret";
}

function getRefreshSecret() {
  return process.env.JWT_REFRESH_SECRET || `${getJwtSecret()}-refresh`;
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      tokenType: "access",
      spotifyId: user.spotifyId,
      displayName: user.displayName,
      email: user.email || "",
      avatarUrl: user.avatarUrl || "",
      spotifyProduct: user.spotifyProduct || "",
      spotifyAccessToken: user.spotifyAccessToken || "",
      spotifyRefreshToken: user.spotifyRefreshToken || "",
      spotifyTokenExpiresAt: user.spotifyTokenExpiresAt || 0,
      isGuest: Boolean(user.isGuest),
    },
    getJwtSecret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || DEFAULT_EXPIRY,
    },
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function signRefreshToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      tokenType: "refresh",
      refreshTokenVersion: user.refreshTokenVersion || 0,
    },
    getRefreshSecret(),
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || DEFAULT_REFRESH_EXPIRY,
    },
  );
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, getRefreshSecret());
}
