# Step 06 - Spotify Auth Foundation and Protected Room APIs

## Goal
Implement account-based access with Spotify OAuth before deeper realtime and music sync phases.

This step adds:
- Backend Spotify OAuth endpoints.
- JWT issuance and verification.
- Protected room and mood APIs.
- Frontend OAuth callback handling.
- Frontend token attachment for API calls.

## Why This Step Matters
Previous steps allowed any client to mutate room state using plain payload usernames. That is fine for prototyping, but it does not satisfy multi-user identity requirements.

With this step:
- Every room/mood action is tied to an authenticated Spotify identity.
- The API now has a clear auth boundary.
- Frontend can reliably know who the user is (`/api/auth/me`).

## Backend Changes

### 1) JWT utility
Added [apps/server/src/utils/jwt.js](../../apps/server/src/utils/jwt.js).

Responsibilities:
- Sign app JWT from normalized user object (`signAuthToken`).
- Verify token (`verifyAuthToken`).
- Read JWT settings from environment (`JWT_SECRET`, `JWT_EXPIRES_IN`).

### 2) Auth middleware
Added [apps/server/src/middleware/auth.js](../../apps/server/src/middleware/auth.js).

Responsibilities:
- Validate `Authorization: Bearer <token>`.
- Decode token and attach `req.user`.
- Return `401` for missing/invalid/expired token.

### 3) Spotify OAuth routes
Added [apps/server/src/routes/auth.routes.js](../../apps/server/src/routes/auth.routes.js).

Endpoints:
- `GET /api/auth/spotify/login`
  - Redirects user to Spotify authorize URL.
- `GET /api/auth/spotify/callback`
  - Exchanges auth code for Spotify token.
  - Fetches Spotify profile (`/v1/me`).
  - Creates app JWT.
  - Redirects to client callback URL with token query param.
- `GET /api/auth/me`
  - Protected route returning normalized authenticated user.

### 4) Server bootstrap wiring
Updated [apps/server/src/index.js](../../apps/server/src/index.js).

Key additions:
- Mounted `authRouter` on `/api/auth`.
- Added `authenticateRequest` middleware for room/mood routers:
  - `/api/rooms` (room create/join/get/leave)
  - `/api/rooms/:roomId/mood`

### 5) Bind room/mood actions to authenticated user
Updated:
- [apps/server/src/routes/rooms.routes.js](../../apps/server/src/routes/rooms.routes.js)
- [apps/server/src/routes/moods.routes.js](../../apps/server/src/routes/moods.routes.js)

Behavioral change:
- Incoming `hostUser`/`userName` payload fields are now optional.
- Backend uses `req.user.displayName` as the actor name for create/join/leave/mood mutations.

This closes impersonation holes where clients could spoof arbitrary usernames.

## Frontend Changes

### 1) Auth storage and OAuth URL helper
Added [apps/client/src/lib/auth.js](../../apps/client/src/lib/auth.js).

Responsibilities:
- Persist/read auth token and user profile in `localStorage`.
- Clear auth state.
- Build Spotify login URL from `VITE_API_URL`.

### 2) API client token attachment
Updated [apps/client/src/lib/api.js](../../apps/client/src/lib/api.js).

Key additions:
- Axios request interceptor injects bearer token from auth storage.
- Added `getMe()` helper for authenticated user fetch.

### 3) OAuth callback page
Added [apps/client/src/pages/AuthCallbackPage.jsx](../../apps/client/src/pages/AuthCallbackPage.jsx).

Flow:
1. Read `token` or `error` from callback query params.
2. Save token to local storage.
3. Call `getMe()` and persist user profile.
4. Redirect to join/create page.
5. On failure, clear auth and return to landing page.

### 4) Router wiring
Updated [apps/client/src/App.jsx](../../apps/client/src/App.jsx):
- Added route `"/auth/callback"`.

### 5) Landing page login wiring
Updated [apps/client/src/pages/LandingPage.jsx](../../apps/client/src/pages/LandingPage.jsx):
- Primary CTA now points to backend Spotify OAuth login endpoint.
- Footer CTA also points to same login endpoint.

### 6) Basic auth gating on app pages
Updated:
- [apps/client/src/pages/JoinCreatePage.jsx](../../apps/client/src/pages/JoinCreatePage.jsx)
- [apps/client/src/pages/MoodSelectionPage.jsx](../../apps/client/src/pages/MoodSelectionPage.jsx)
- [apps/client/src/pages/MusicRoomPage.jsx](../../apps/client/src/pages/MusicRoomPage.jsx)

Behavior:
- If no auth token exists, redirect to landing page.
- Join/Create page pre-fills display name from authenticated profile.

## Environment Variables
Updated [apps/server/.env.example](../../apps/server/.env.example):
- Added `JWT_EXPIRES_IN=7d`
- Added `SPOTIFY_SCOPE=...`

Required for this phase:
- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `SPOTIFY_REDIRECT_URI`
- `JWT_SECRET`
- `CLIENT_URL`

## Verification

### Frontend build
Command:

```bash
npm run build:client
```

Result:
- Success. Vite build completed with no compile errors.

### Backend health smoke
Command used:
- Start server briefly with a background job.
- Hit `GET /api/health`.
- Stop server.

Result:
- Health response returned `ok: true`.

## Notes and Limitations
- Full Spotify playback token persistence/refresh is not yet implemented in this step.
- Socket authentication is not yet enforced (REST is now protected). This is scheduled for the realtime hardening phase.
- JWT currently contains profile identity only (sufficient for room actor identity in current flows).

## Next Step
Step 07 should focus on realtime collaboration authority:
- Authenticate socket connections using JWT.
- Track live presence and disconnect cleanup.
- Start backend-authoritative queue/vote event pipeline.
