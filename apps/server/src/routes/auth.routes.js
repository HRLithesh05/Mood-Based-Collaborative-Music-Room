import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { authenticateRequest } from "../middleware/auth.js";
import { User } from "../models/User.js";
import {
  signAuthToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt.js";
import { ensureFreshSpotifySessionForUser } from "../utils/spotify.js";

const router = express.Router();

const SPOTIFY_ACCOUNTS_BASE = "https://accounts.spotify.com";
const SPOTIFY_API_BASE = "https://api.spotify.com/v1";
const DEFAULT_SCOPE = [
  "user-read-email",
  "user-read-private",
  "streaming",
  "user-modify-playback-state",
  "user-read-playback-state",
].join(" ");
const REGISTER_STATE_EXPIRY = "10m";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
  displayName: z.string().min(2).max(40),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

const guestSchema = z.object({
  displayName: z.string().min(2).max(40),
});

function isLoopbackHost(hostname) {
  return hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
}

function isPrivateIpv4Host(hostname) {
  const value = String(hostname || "").trim();
  const match = value.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) {
    return false;
  }

  const octets = match.slice(1).map((part) => Number(part));
  if (octets.some((octet) => Number.isNaN(octet) || octet < 0 || octet > 255)) {
    return false;
  }

  if (octets[0] === 10) {
    return true;
  }

  if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) {
    return true;
  }

  if (octets[0] === 192 && octets[1] === 168) {
    return true;
  }

  return false;
}

function validateSpotifyRedirectUri(redirectUri) {
  try {
    const parsed = new URL(redirectUri);
    const hostname = parsed.hostname;

    if (hostname === "localhost") {
      return {
        ok: false,
        reason:
          "SPOTIFY_REDIRECT_URI must not use localhost. Use explicit loopback IPv4/IPv6 (127.0.0.1 or [::1]) or HTTPS.",
      };
    }

    if (
      parsed.protocol === "http:" &&
      !isLoopbackHost(hostname) &&
      !isPrivateIpv4Host(hostname)
    ) {
      return {
        ok: false,
        reason:
          "HTTP redirect URIs are allowed only for loopback or private LAN IPv4 addresses. Use HTTPS for other hosts.",
      };
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        ok: false,
        reason: "SPOTIFY_REDIRECT_URI must use HTTP or HTTPS.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "SPOTIFY_REDIRECT_URI is not a valid URL.",
    };
  }
}

function getClientOrigin() {
  return process.env.CLIENT_URL || "http://localhost:5173";
}

function getRequiredEnv() {
  return {
    clientId: process.env.SPOTIFY_CLIENT_ID,
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
    redirectUri:
      process.env.SPOTIFY_REDIRECT_URI ||
      "http://127.0.0.1:5000/api/auth/spotify/callback",
    scope: process.env.SPOTIFY_SCOPE || DEFAULT_SCOPE,
  };
}

function getRegistrationStateSecret() {
  return `${process.env.JWT_SECRET || "mood-room-dev-secret"}-register-state`;
}

function signRegistrationState(userId) {
  return jwt.sign(
    {
      tokenType: "register_state",
      purpose: "register_spotify",
      userId,
    },
    getRegistrationStateSecret(),
    {
      expiresIn: REGISTER_STATE_EXPIRY,
    },
  );
}

function verifyRegistrationState(token) {
  if (!token) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, getRegistrationStateSecret());
    if (decoded?.tokenType !== "register_state" || decoded?.purpose !== "register_spotify") {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

function buildSpotifyAuthorizeUrl({ clientId, redirectUri, scope, state }) {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope,
    state,
    show_dialog: "true",
  });

  return `${SPOTIFY_ACCOUNTS_BASE}/authorize?${params.toString()}`;
}

function mapUserForToken(user) {
  return {
    id: String(user._id),
    spotifyId: user.spotifyId || "",
    displayName: user.displayName,
    email: user.email,
    avatarUrl: user.avatarUrl || "",
    spotifyProduct: user.spotifyProduct || "",
    spotifyAccessToken: user.spotifyAccessToken || "",
    spotifyRefreshToken: user.spotifyRefreshToken || "",
    spotifyTokenExpiresAt: user.spotifyTokenExpiresAt || 0,
    isGuest: Boolean(user.isGuest),
    refreshTokenVersion: user.refreshTokenVersion || 0,
  };
}

function mapUserPublic(user) {
  return {
    id: String(user._id),
    spotifyId: user.spotifyId || "",
    displayName: user.displayName,
    email: user.email,
    avatarUrl: user.avatarUrl || "",
    spotifyProduct: user.spotifyProduct || "",
    hasSpotifyLinked: Boolean(user.spotifyId),
    isGuest: false,
  };
}

function issueAuthBundle(user) {
  const tokenUser = mapUserForToken(user);
  return {
    accessToken: signAuthToken(tokenUser),
    refreshToken: signRefreshToken({
      id: tokenUser.id,
      refreshTokenVersion: tokenUser.refreshTokenVersion,
    }),
    user: mapUserPublic(user),
  };
}

function buildGuestBundle(displayName) {
  const safeDisplayName = String(displayName || "Listener")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 40);
  const guestId = `guest:${crypto.randomUUID()}`;
  const guestUser = {
    id: guestId,
    spotifyId: "",
    displayName: safeDisplayName || "Listener",
    email: "",
    avatarUrl: "",
    spotifyProduct: "",
    spotifyAccessToken: "",
    spotifyRefreshToken: "",
    spotifyTokenExpiresAt: 0,
    refreshTokenVersion: 0,
    isGuest: true,
  };

  return {
    accessToken: signAuthToken(guestUser),
    refreshToken: "",
    user: {
      id: guestUser.id,
      spotifyId: "",
      displayName: guestUser.displayName,
      email: "",
      avatarUrl: "",
      spotifyProduct: "",
      hasSpotifyLinked: false,
      isGuest: true,
    },
  };
}

router.post("/guest", (req, res) => {
  const parsed = guestSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  return res.status(200).json({
    ok: true,
    ...buildGuestBundle(parsed.data.displayName),
  });
});

router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const { clientId, redirectUri, scope } = getRequiredEnv();
  const redirectUriValidation = validateSpotifyRedirectUri(redirectUri || "");

  if (!clientId || !redirectUri) {
    return res.status(500).json({
      ok: false,
      message: "Spotify OAuth is required for registration but is not configured",
    });
  }

  if (!redirectUriValidation.ok) {
    return res.status(500).json({
      ok: false,
      message: redirectUriValidation.reason,
    });
  }

  try {
    const normalizedEmail = parsed.data.email.toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    let user;

    if (existing && existing.registrationStatus !== "pending_spotify") {
      return res.status(409).json({
        ok: false,
        message: "Email already registered. Please login.",
      });
    }

    if (existing && existing.registrationStatus === "pending_spotify") {
      existing.displayName = parsed.data.displayName;
      existing.passwordHash = passwordHash;
      existing.avatarUrl = "";
      existing.spotifyId = "";
      existing.spotifyProduct = "";
      existing.spotifyAccessToken = "";
      existing.spotifyRefreshToken = "";
      existing.spotifyTokenExpiresAt = 0;
      existing.lastLoginAt = null;
      user = await existing.save();
    } else {
      user = await User.create({
        email: normalizedEmail,
        displayName: parsed.data.displayName,
        passwordHash,
        registrationStatus: "pending_spotify",
        lastLoginAt: null,
      });
    }

    const registrationState = signRegistrationState(String(user._id));
    const spotifyLoginUrl = buildSpotifyAuthorizeUrl({
      clientId,
      redirectUri,
      scope,
      state: registrationState,
    });

    return res.status(201).json({
      ok: true,
      requiresSpotify: true,
      spotifyLoginUrl,
      message: "Continue with Spotify to activate your account",
    });
  } catch {
    return res.status(500).json({ ok: false, message: "Could not register user" });
  }
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  try {
    const user = await User.findOne({ email: parsed.data.email.toLowerCase() });
    if (!user || !user.passwordHash) {
      return res.status(401).json({ ok: false, message: "Invalid credentials" });
    }

    if (user.registrationStatus !== "active" || !user.spotifyId) {
      return res.status(403).json({
        ok: false,
        message: "Complete Spotify authentication to activate your account",
      });
    }

    const isValid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ ok: false, message: "Invalid credentials" });
    }

    user.lastLoginAt = new Date();
    await user.save();

    return res.status(200).json({
      ok: true,
      ...issueAuthBundle(user),
    });
  } catch {
    return res.status(500).json({ ok: false, message: "Could not login" });
  }
});

router.post("/refresh", async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  try {
    const decoded = verifyRefreshToken(parsed.data.refreshToken);
    if (decoded?.tokenType !== "refresh") {
      return res.status(401).json({ ok: false, message: "Invalid refresh token" });
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ ok: false, message: "Invalid refresh token" });
    }

    if ((decoded.refreshTokenVersion || 0) !== (user.refreshTokenVersion || 0)) {
      return res.status(401).json({ ok: false, message: "Refresh token expired" });
    }

    return res.status(200).json({
      ok: true,
      ...issueAuthBundle(user),
    });
  } catch {
    return res.status(401).json({ ok: false, message: "Invalid refresh token" });
  }
});

router.post("/logout", authenticateRequest, async (req, res) => {
  if (req.user?.isGuest || String(req.user?.sub || "").startsWith("guest:")) {
    return res.status(200).json({ ok: true });
  }

  try {
    await User.findByIdAndUpdate(req.user.sub, {
      $inc: { refreshTokenVersion: 1 },
    });

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ ok: false, message: "Could not logout" });
  }
});

router.get("/spotify/login", (req, res) => {
  const { clientId, redirectUri, scope } = getRequiredEnv();
  const redirectUriValidation = validateSpotifyRedirectUri(redirectUri || "");

  if (!clientId || !redirectUri) {
    return res.status(500).json({
      ok: false,
      message: "Spotify OAuth is not configured",
    });
  }

  if (!redirectUriValidation.ok) {
    return res.status(500).json({
      ok: false,
      message: redirectUriValidation.reason,
    });
  }

  const incomingState = typeof req.query.state === "string" ? req.query.state : "";
  const state = incomingState || crypto.randomBytes(16).toString("hex");
  const authorizeUrl = buildSpotifyAuthorizeUrl({
    clientId,
    redirectUri,
    scope,
    state,
  });

  return res.redirect(authorizeUrl);
});

router.get("/spotify/callback", async (req, res) => {
  const { code, error } = req.query;
  const { clientId, clientSecret, redirectUri } = getRequiredEnv();
  const redirectUriValidation = validateSpotifyRedirectUri(redirectUri || "");

  if (error) {
    const destination = `${getClientOrigin()}/auth/callback?error=${encodeURIComponent(String(error))}`;
    return res.redirect(destination);
  }

  if (!code || !clientId || !clientSecret || !redirectUri) {
    return res.status(400).json({
      ok: false,
      message: "Missing Spotify callback parameters or configuration",
    });
  }

  if (!redirectUriValidation.ok) {
    return res.status(400).json({
      ok: false,
      message: redirectUriValidation.reason,
    });
  }

  try {
    const tokenParams = new URLSearchParams({
      grant_type: "authorization_code",
      code: String(code),
      redirect_uri: redirectUri,
    });

    const tokenResponse = await fetch(`${SPOTIFY_ACCOUNTS_BASE}/api/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      },
      body: tokenParams,
    });

    if (!tokenResponse.ok) {
      const detail = await tokenResponse.text();
      throw new Error(`Token exchange failed: ${detail}`);
    }

    const spotifyToken = await tokenResponse.json();

    const profileResponse = await fetch(`${SPOTIFY_API_BASE}/me`, {
      headers: {
        Authorization: `Bearer ${spotifyToken.access_token}`,
      },
    });

    if (!profileResponse.ok) {
      const detail = await profileResponse.text();
      throw new Error(`Spotify profile fetch failed: ${detail}`);
    }

    const spotifyUser = await profileResponse.json();
    const registrationState = verifyRegistrationState(typeof req.query.state === "string" ? req.query.state : "");

    if (registrationState?.purpose === "register_spotify") {
      const pendingUser = await User.findById(registrationState.userId);
      if (!pendingUser || pendingUser.registrationStatus !== "pending_spotify") {
        const destination = `${getClientOrigin()}/auth/callback?error=${encodeURIComponent("registration_expired")}`;
        return res.redirect(destination);
      }

      const spotifyConflict = await User.findOne({
        spotifyId: spotifyUser.id,
        _id: { $ne: pendingUser._id },
      });

      if (spotifyConflict) {
        const destination = `${getClientOrigin()}/auth/callback?error=${encodeURIComponent("spotify_already_linked")}`;
        return res.redirect(destination);
      }

      pendingUser.spotifyId = spotifyUser.id;
      pendingUser.displayName = spotifyUser.display_name || pendingUser.displayName;
      pendingUser.avatarUrl = spotifyUser.images?.[0]?.url || pendingUser.avatarUrl;
      pendingUser.spotifyProduct = spotifyUser.product || "";
      pendingUser.spotifyAccessToken = spotifyToken.access_token;
      pendingUser.spotifyRefreshToken = spotifyToken.refresh_token || pendingUser.spotifyRefreshToken;
      pendingUser.spotifyTokenExpiresAt = Date.now() + (spotifyToken.expires_in || 3600) * 1000;
      pendingUser.registrationStatus = "active";
      pendingUser.lastLoginAt = new Date();
      await pendingUser.save();

      const bundle = issueAuthBundle(pendingUser);
      const destination = `${getClientOrigin()}/auth/callback?token=${encodeURIComponent(bundle.accessToken)}&refreshToken=${encodeURIComponent(bundle.refreshToken)}`;
      return res.redirect(destination);
    }

    const spotifyEmail = (spotifyUser.email || `spotify-${spotifyUser.id}@local.moodroom`).toLowerCase();
    let user = await User.findOne({ spotifyId: spotifyUser.id });

    if (!user) {
      const emailConflict = await User.findOne({ email: spotifyEmail });
      if (emailConflict) {
        emailConflict.spotifyId = spotifyUser.id;
        emailConflict.displayName = spotifyUser.display_name || emailConflict.displayName;
        emailConflict.avatarUrl = spotifyUser.images?.[0]?.url || emailConflict.avatarUrl;
        emailConflict.spotifyProduct = spotifyUser.product || "";
        emailConflict.spotifyAccessToken = spotifyToken.access_token;
        emailConflict.spotifyRefreshToken = spotifyToken.refresh_token || emailConflict.spotifyRefreshToken;
        emailConflict.spotifyTokenExpiresAt = Date.now() + (spotifyToken.expires_in || 3600) * 1000;
        emailConflict.registrationStatus = "active";
        emailConflict.lastLoginAt = new Date();
        await emailConflict.save();
        user = emailConflict;
      } else {
        user = await User.create({
          email: spotifyEmail,
          displayName: spotifyUser.display_name || spotifyUser.id,
          avatarUrl: spotifyUser.images?.[0]?.url || "",
          spotifyId: spotifyUser.id,
          spotifyProduct: spotifyUser.product || "",
          spotifyAccessToken: spotifyToken.access_token,
          spotifyRefreshToken: spotifyToken.refresh_token || "",
          spotifyTokenExpiresAt: Date.now() + (spotifyToken.expires_in || 3600) * 1000,
          registrationStatus: "active",
          lastLoginAt: new Date(),
        });
      }
    } else {
      user.spotifyId = spotifyUser.id;
      user.displayName = spotifyUser.display_name || user.displayName;
      user.avatarUrl = spotifyUser.images?.[0]?.url || user.avatarUrl;
      user.spotifyProduct = spotifyUser.product || "";
      user.spotifyAccessToken = spotifyToken.access_token;
      user.spotifyRefreshToken = spotifyToken.refresh_token || user.spotifyRefreshToken;
      user.spotifyTokenExpiresAt = Date.now() + (spotifyToken.expires_in || 3600) * 1000;
      user.registrationStatus = "active";
      user.lastLoginAt = new Date();
      await user.save();
    }

    const bundle = issueAuthBundle(user);
    const destination = `${getClientOrigin()}/auth/callback?token=${encodeURIComponent(bundle.accessToken)}&refreshToken=${encodeURIComponent(bundle.refreshToken)}`;

    return res.redirect(destination);
  } catch (callbackError) {
    const destination = `${getClientOrigin()}/auth/callback?error=${encodeURIComponent("spotify_callback_failed")}`;
    console.error(callbackError);
    return res.redirect(destination);
  }
});

router.get("/me", authenticateRequest, (req, res) => {
  return res.status(200).json({
    ok: true,
    user: {
      id: req.user.sub,
      spotifyId: req.user.spotifyId,
      displayName: req.user.displayName,
      email: req.user.email,
      avatarUrl: req.user.avatarUrl,
      spotifyProduct: req.user.spotifyProduct || "",
      hasSpotifyLinked: Boolean(req.user.spotifyId),
      isGuest: Boolean(req.user.isGuest),
    },
  });
});

router.get("/spotify-token", authenticateRequest, async (req, res) => {
  if (req.user?.isGuest || String(req.user?.sub || "").startsWith("guest:")) {
    return res.status(403).json({
      ok: false,
      message: "Only the host Spotify account can provide playback credentials.",
    });
  }

  try {
    const session = await ensureFreshSpotifySessionForUser(req.user.sub, {
      minValidityMs: 60_000,
    });

    if (!session.ok || !session.accessToken) {
      return res.status(401).json({
        ok: false,
        message: "Spotify access token missing. Please sign in again.",
      });
    }

    return res.status(200).json({
      ok: true,
      accessToken: session.accessToken,
      expiresAt: session.expiresAt || 0,
      spotifyProduct: session.spotifyProduct || "",
      refreshed: Boolean(session.refreshed),
    });
  } catch {
    return res.status(500).json({
      ok: false,
      message: "Could not resolve Spotify token",
    });
  }
});

export default router;
