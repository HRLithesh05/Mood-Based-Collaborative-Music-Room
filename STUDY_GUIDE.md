# Mood-Based Collaborative Music Room - Complete Study Guide

## Purpose
This guide is your deep study companion for:
- class presentation prep
- viva/interview questions
- resume talking points
- technical discussion confidence

It is based on the current implementation in this repository (frontend, backend, shared package, scripts, and milestone history).

---

## 1. One-Minute Project Pitch
Mood-Based Collaborative Music Room (branded in UI as MusicRoom) is a real-time collaborative listening platform where users create or join a room, submit their mood, and influence a shared queue and playback together. The app combines:
- a React + Vite frontend
- an Express + Socket.IO backend
- MongoDB for user persistence
- Spotify OAuth + playback/search integration
- optional Gemini-assisted mood/query intelligence

The strongest engineering theme is reliability under real-world issues: token expiry, missing active devices, Spotify rate limits, duplicate tracks, and multilingual balancing.

---

## 2. Core Product Problem and Solution

### Problem
Group listening apps usually fail in one or more of these areas:
- poor real-time synchronization
- queue chaos from duplicates/repeats
- weak personalization
- fragile third-party API integration (especially Spotify)
- bad mobile/LAN/public sharing flow

### Solution in This Project
This project solves those with:
- room-state snapshots over Socket.IO
- a hybrid queue engine (curated seeds + search + recommendations + fallback)
- mood-driven queue shaping
- vote-driven transition logic
- pre-join mood capture flow
- token/device fallback chains for playback resilience
- LAN and ngrok-friendly networking helpers

---

## 3. Monorepo and Repository Map

```text
apps/
	client/        React + Vite frontend
	server/        Express + Socket.IO backend
packages/
	shared/        shared constants/event contracts
docs/
	steps/         implementation milestones (08 to 33)
scripts/
	setup-public-ngrok.ps1
```

Root scripts from `package.json`:
- `npm run install:all`
- `npm run start:server`
- `npm run start:client`
- `npm run build:client`
- `npm run setup:public`
- `npm run setup:public:env-only`

---

## 4. Runtime Architecture (Request + Real-Time)

### High-level flow
1. Frontend sends REST requests for mutations and fetches.
2. Backend updates in-memory room state (and Mongo user state where relevant).
3. Backend emits `room:state` snapshots to all room sockets.
4. Frontend `useRoomState` consumes latest snapshot as source of truth.
5. Playback actions call Spotify APIs through backend logic.

### Persistence model
- MongoDB: user accounts, credentials, Spotify tokens
- In-memory store: rooms, queue, votes, participants, playback state, mood map

Implication:
- user auth data survives restart
- active room runtime state does not survive backend restart

---

## 5. Environment and Configuration

## 5.1 Server env keys (`apps/server/.env`)
- `PORT`
- `CLIENT_URL`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `JWT_REFRESH_SECRET` (optional)
- `JWT_REFRESH_EXPIRES_IN` (optional)
- `MONGODB_URI`
- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `SPOTIFY_REDIRECT_URI`
- `SPOTIFY_SCOPE`
- `GEMINI_API_KEY` or `GOOGLE_API_KEY` (optional)

## 5.2 Client env keys (`apps/client/.env`)
- `VITE_API_URL`
- `VITE_SOCKET_URL`
- `VITE_PUBLIC_APP_URL`
- `VITE_DISABLE_LAN_REDIRECT` (optional)

## 5.3 Startup guardrails
Server startup validates required env variables and blocks startup if:
- missing critical values
- Spotify credentials are still placeholders

This prevents confusing runtime failures during OAuth.

---

## 6. Backend Deep Dive

## 6.1 Server bootstrap (`apps/server/src/index.js`)
Main responsibilities:
- load `.env`
- validate envs
- configure CORS + Helmet + JSON + Morgan
- allow localhost/loopback/private-LAN origins
- initialize HTTP + Socket.IO
- mount route groups
- expose:
	- `GET /api/health`
	- `GET /api/meta` (includes LAN origin metadata)
- connect MongoDB
- start HTTP server

Socket events handled at connect level:
- `room:join` -> join socket room
- `room:leave` -> leave socket room

## 6.2 Auth middleware (`apps/server/src/middleware/auth.js`)
- expects `Authorization: Bearer <token>`
- verifies access token via JWT utility
- injects decoded payload in `req.user`
- returns 401 for missing/invalid token

## 6.3 JWT utility (`apps/server/src/utils/jwt.js`)
### Access token payload includes:
- `sub`, `tokenType`
- profile fields
- Spotify session fields
- guest flag

### Refresh token payload includes:
- `sub`
- `tokenType: refresh`
- `refreshTokenVersion`

Refresh version is critical for token invalidation on logout.

## 6.4 Spotify session utility (`apps/server/src/utils/spotify.js`)
`ensureFreshSpotifySessionForUser(userId, options)`:
- loads user
- checks if token is valid with minimum remaining validity
- refreshes with refresh token if needed
- stores refreshed token and expiry in Mongo
- returns structured status (`ok`, `reason`, `refreshed`)

## 6.5 User model (`apps/server/src/models/User.js`)
Key fields:
- identity: `email`, `displayName`
- auth: `passwordHash`, `refreshTokenVersion`, `lastLoginAt`
- registration state: `registrationStatus` (`pending_spotify` or `active`)
- Spotify linkage: `spotifyId`, `spotifyProduct`, tokens and expiry

---

## 7. In-Memory Room Engine (`apps/server/src/data/store.js`)

## 7.1 Why this module matters
This file is the runtime heart of collaboration logic:
- room creation/join/leave
- mood aggregation
- queue mutation
- playback state mutation
- vote mutation and queue reorder
- public room projection

## 7.2 Room structure (runtime)
Each room tracks:
- identifiers: `id`, `code`, `name`, `theme`
- host identity and Spotify session fields
- participants and `moodsByUser`
- vibe summary: dominant mood + energy + counts
- playback: current track id, isPlaying, volume, position, startedAt
- queue
- anti-repeat state: `trackHistoryIds`
- language balancing counts: `languageHistoryCounts`

## 7.3 Vibe aggregation logic
`aggregateVibe()` computes:
- mood counts from `moodsByUser`
- dominant mood = max count
- energy = average of mood weights (happy/chill/etc. mapped to numeric weights)

## 7.4 Queue safeguards
`addTrackToQueue()` enforces:
- no empty id
- no duplicate in current queue
- no current-track repeat
- no recent history repeat unless `allowHistoryRepeat = true`

It also updates:
- `trackHistoryIds`
- `languageHistoryCounts`
- initial playback track if queue was empty

## 7.5 Playback controls in store
- `setPlaybackState()` handles play/pause/volume/track change
- `advanceToNextTrack()` pops current and moves to next
- `removeTrackFromQueue()` handles current-track removal safely

## 7.6 Vote behavior
`voteTrack()`:
- maps `dope` to +1 and `drop` to -1
- stores user-level vote in `votesByUser`
- updates aggregate `voteScore`
- reorders non-current queue tracks by vote score while keeping current track pinned

---

## 8. API Routes and Behavior

## 8.1 Auth routes (`apps/server/src/routes/auth.routes.js`)
### Endpoints
- `POST /api/auth/guest`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/spotify/login`
- `GET /api/auth/spotify/callback`
- `GET /api/auth/me`
- `GET /api/auth/spotify-token`

### Important flow details
- Registration creates `pending_spotify` account and returns Spotify login URL.
- Spotify callback handles both:
	- completion of pending registration
	- direct Spotify login/upsert flow
- Refresh endpoint verifies `refreshTokenVersion`.
- Logout increments `refreshTokenVersion` to invalidate old refresh tokens.
- Guest auth creates JWT access token without Spotify linkage.

### Security check
`validateSpotifyRedirectUri()` enforces:
- no `localhost` in redirect URI
- only loopback/private-LAN allowed on plain HTTP
- otherwise require HTTPS

## 8.2 Room routes (`apps/server/src/routes/rooms.routes.js`)
- `POST /api/rooms` create room
- `POST /api/rooms/join`
- `GET /api/rooms/:roomId`
- `POST /api/rooms/:roomId/leave`
- `PATCH /api/rooms/:roomId/settings`

Behavior notes:
- create route attempts fresh host Spotify session before seeding host token fields
- settings update is host-only (validated in store)
- all mutations emit `room:state`

## 8.3 Mood routes (`apps/server/src/routes/moods.routes.js`)
- `POST /api/rooms/mood/classify`
- `POST /api/rooms/:roomId/mood`

Mood resolution pipeline:
1. manual mood normalization if provided
2. deterministic text classifier:
	- keyword map
	- weighted regex phrase rules
	- sentiment delta scoring
3. optional Gemini classifier call
4. confidence arbitration logic

Supported mood domain:
- happy, chill, sad, hype, focused, romantic, nostalgic, angry

## 8.4 Music routes (`apps/server/src/routes/music.routes.js`)
### Endpoints
- `GET /api/music/:roomId/current-track`
- `POST /api/music/:roomId/queue/add`
- `POST /api/music/:roomId/queue/add-search`
- `POST /api/music/:roomId/queue/add-link`
- `DELETE /api/music/:roomId/queue/:trackId`
- `POST /api/music/:roomId/host-device`
- `POST /api/music/:roomId/play`
- `POST /api/music/:roomId/pause`
- `POST /api/music/:roomId/next`
- `POST /api/music/:roomId/volume`
- `POST /api/music/:roomId/vote`

### Key request schemas
- queue add: `{ strategy?, count?, languagePlan?, instant? }`
- vote: `{ trackId, vote: "dope"|"drop" }`
- play: `{ trackId?, deviceId? }`
- volume: `{ volume }`

### Queue generation strategy (important interview topic)
Queue candidates are assembled from multiple sources:
1. curated mood catalog
2. multilingual mood-language pools
3. Gemini-generated query rows (optional)
4. Spotify search results
5. Spotify recommendations
6. fallback known-track pool

Then ranked by:
- mood signal match
- vote affinity
- language balancing
- preview availability
- tie-break jitter

### Tri-language strict mode
When `languagePlan = tri-language`:
- attempts strict EN -> HI -> KN track fill
- uses bucket-specific queries and fallbacks
- retries under rate-limit conditions
- can return `tri-language-incomplete` explicitly when strict fill fails

### Anti-repeat strategy
Queue exclusion can include:
- current track
- existing queue
- history window (`trackHistoryIds`)

There is a two-phase style in logic where stricter exclusion can relax to queue-only in some branches to avoid dead-end no-result situations.

### Spotify resilience chain
Token and playback resolution uses fallback steps:
1. resolve host token
2. validate token health (`/v1/me`)
3. force host refresh if 401
4. force actor refresh if host path fails
5. fallback app client-credentials token for discovery calls

Playback target logic:
- resolves device list
- picks preferred/active/playable devices
- attempts transfer+play
- retries on no-active-device
- retries on auth-expired/missing-input after token refresh
- falls back to alternate queue tracks when current track unplayable

### Vote-triggered transitions
Vote endpoint can auto-advance current track.

Thresholds:
- drop threshold = `-max(2, ceil(participants/2))`
- dope threshold = `max(2, participants)`

It optionally pauses briefly, advances to next, syncs Spotify, and emits updated room state.

---

## 9. Frontend Deep Dive

## 9.1 Routing (`apps/client/src/App.jsx`)
Main routes:
- `/`
- `/login`, `/register`, `/login/spotify`, `/auth/callback`
- `/join-create`, `/join`
- `/my-rooms`
- `/mood-selection`, `/mood-selection/:roomId`
- `/room/:roomId`, `/music-room/:roomId`
- `/room/:roomId/settings`

### Network origin guard
`NetworkOriginGuard` can auto-redirect browser from localhost to preferred LAN/public origin using runtime resolution logic.

## 9.2 Runtime URL resolver (`apps/client/src/lib/runtime.js`)
Provides:
- `resolvePublicAppOrigin()`
- `resolveApiBaseUrl()`
- `resolveSocketBaseUrl()`
- `resolvePreferredNetworkOrigin()` (fetches `/api/meta` for LAN origin discovery)

## 9.3 API client (`apps/client/src/lib/api.js`)
- Axios instance with bearer token injection
- 401 interceptor with single refresh flow
- refresh request de-duplication via `refreshRequest` promise lock
- clears auth on refresh failure

## 9.4 Local storage/session helpers
`apps/client/src/lib/auth.js` keys:
- `mood-room-auth-token`
- `mood-room-refresh-token`
- `mood-room-auth-user`

`apps/client/src/lib/session.js` keys:
- `mood-room-session`
- `mood-room-pending-join`

Note: despite the name, pending join is also stored in localStorage (not sessionStorage).

## 9.5 Socket client (`apps/client/src/lib/socket.js`)
- singleton Socket.IO client
- dev mode uses polling-only transport to reduce Vite websocket proxy instability
- prod allows websocket + polling fallback

## 9.6 Room sync hook (`apps/client/src/hooks/useRoomState.js`)
Responsibilities:
- fetch initial room via API
- emit `room:join`
- listen to `room:state` as primary snapshot
- also listens to `queue:updated` and `presence:updated`
- cleanup on unmount emits `room:leave` and removes listeners

---

## 10. Frontend Page-by-Page Learning Notes

## 10.1 Landing page
- auth-aware primary CTA
- uses top and bottom nav shared components
- large branded marketing sections and QR modal

## 10.2 Login/Register/Auth callback
- password login path
- registration requires Spotify completion
- callback saves token bundle then fetches `/auth/me`

## 10.3 Join/Create page
Key flows:
- host room creation (Spotify-linked account required)
- quick join
- mood-first join (`savePendingJoin` then navigate to prejoin mood page)
- QR scan with `html5-qrcode`

On successful room creation:
- stores session
- opens QR modal
- modal close can route to mood selection for that room

## 10.4 Mood selection page
Two modes:
- prejoin mode (`?mode=prejoin`)
- in-room mood update mode

Capabilities:
- classify free text mood
- quick mood buttons
- prejoin flow: join room + submit mood + save session + clear pending join

## 10.5 My Rooms page
- reads stored room session
- tries to fetch room
- offers rejoin, mood settings, and clear cache actions

## 10.6 Room settings page
- fetches room
- host updates name/theme via `PATCH /rooms/:roomId/settings`

## 10.7 Music room page (most critical)
Main state concerns:
- optimistic current track handling for skip transitions
- playback/volume/progress state sync
- search cooldown to prevent rate-limit storms
- add-track modal with 3 modes:
	- mood single
	- mood tri-language pack
	- search
	- link
- Spotify reconnect notice and chip
- vote actions and queue removal
- auto-seed first mood song for empty fresh host room
- host-only control enforcement for playback/volume

Also includes:
- auto-next at track end (guarded by anti-thrash refs)
- progress ticker
- transition overlay text states

---

## 11. Shared Contracts (`packages/shared/src/index.js`)
Defines:
- `MOODS`
- `ROOM_THEMES`
- `ROOM_STATUS`
- `VOTE_TYPE` (legacy naming includes upvote/downvote values)
- `SOCKET_EVENTS`

Important practical note:
- Frontend vote API calls convert UI vote intent into backend contract (`dope`/`drop`).

---

## 12. Docs/Steps Timeline - Why the Code Has Many Guardrails
The codebase evolved through step docs in `docs/steps` (08 to 33), including:
- LAN/QR reliability
- transition latency optimization
- frontend rebrand/motion polish
- network origin auto-redirect
- ngrok public setup automation
- prejoin flow and user-centric onboarding
- queue controls and multilingual balancing
- tri-language strict pack behavior
- search cooldown and 429 retry UX
- playback stability and no-repeat constraints

When explaining this project, emphasize that complexity in `music.routes.js` is intentional and historically driven by real regressions that were hardened step by step.

---

## 13. Operations and Public Hosting

## 13.1 Local development
1. `npm run install:all`
2. `npm run start:server`
3. `npm run start:client`

## 13.2 Public hosting via ngrok
- `ngrok.yml` is configured for frontend tunnel (5173)
- frontend proxies `/api` and `/socket.io` to backend
- `scripts/setup-public-ngrok.ps1` can:
	- start services if needed
	- inspect ngrok tunnels via local API (`127.0.0.1:4040`)
	- patch env URLs automatically
	- print required Spotify callback URL

Security note:
- current `ngrok.yml` contains an auth token in repo; rotate it if exposed.

---

## 14. Known Constraints and Engineering Risks
1. Room runtime is in-memory only (not restart-persistent).
2. `music.routes.js` is very large and should be modularized for maintainability.
3. Root helper scripts/docs like `HOW_TO_RUN.md`, `QUICK_START.md`, many `.bat` files are empty placeholders.
4. Automated test suite is currently minimal/nonexistent.
5. `express-rate-limit` exists as a dependency but route-level middleware usage is not active.

---

## 15. High-Value Interview / Viva Questions with Answer Direction

1. Why keep room state in memory?
- Lower latency and simple real-time mutation model; tradeoff is no restart durability.

2. How do you prevent unauthorized room/music actions?
- Protected route groups behind JWT middleware; token verified for each request.

3. How is refresh token invalidation handled?
- `refreshTokenVersion` in DB; logout increments version, old refresh tokens become invalid.

4. Why both deterministic mood logic and Gemini?
- Deterministic path ensures baseline reliability and explainability; Gemini adds semantic flexibility when available.

5. What happens when Spotify token expires mid-playback?
- Health check and refresh fallback chain attempts host refresh then actor refresh before failing.

6. How do you avoid queue duplicates?
- current track, queue IDs, and history window exclusions via `buildQueueExclusionIds` + store checks.

7. How does tri-language work?
- strict ordered bucket attempts (English, Hindi, Kannada) with fallback and explicit incomplete response.

8. How do you reduce Spotify 429 failures?
- search cooldown in frontend, retry logic, and recovery strategies in backend queue pipeline.

9. How is real-time consistency maintained?
- server emits room snapshots; clients treat `room:state` as authoritative.

10. How do you support guests?
- guest JWT session with display name path for low-friction joining.

11. Why is there a network-origin redirect system?
- to avoid localhost-only links and improve phone/LAN access reliability.

12. How do you handle host playback device selection?
- backend fetches Spotify devices, picks preferred/active/playable list, and attempts transfer+play.

13. What if track is unplayable?
- playback switches to alternate playable queue tracks and retries.

14. What if no host token exists for discovery?
- fallback to app client-credentials token for search/discovery paths.

15. What data survives server restart?
- user accounts/tokens in Mongo survive; active room runtime state does not.

16. How are votes converted from UI to backend?
- UI upvote/downvote mapped to backend dope/drop payload.

17. What are your top refactor priorities?
- split `music.routes.js`, add integration tests, persist room runtime state.

18. How would you scale this?
- external room store (Redis), horizontal socket scaling, persistent event stream.

19. Why is polling used in dev socket config?
- to avoid local ws proxy ECONNRESET instability in Vite dev environments.

20. What is your biggest design tradeoff?
- speed and user experience vs modular complexity in playback/queue resilience logic.

---

## 16. Resume Talking Points (Editable)

Use/adapt these bullets:
- Built a full-stack real-time collaborative music room app using React, Express, Socket.IO, and MongoDB.
- Designed and implemented a mood-driven multilingual recommendation pipeline with duplicate-prevention and no-repeat safeguards.
- Integrated Spotify OAuth, device-aware playback controls, token refresh lifecycle, and resilient fallback strategies for auth/device/rate-limit failures.
- Implemented vote-threshold auto-transition logic to crowd-control queue flow in real time.
- Created LAN/ngrok-ready runtime URL resolution and QR-based mobile join flow for local and public access.
- Hardened production behavior through iterative regression fixes documented across 25+ implementation steps.

---

## 17. Demo Script (Class Presentation Friendly)

## 5-minute demo
1. Show landing and explain product problem.
2. Login/register path quickly.
3. Create room as host, show code and QR.
4. Join from second client (or simulate participant).
5. Set mood and show vibe update.
6. Add track by mood and by search.
7. Vote dope/drop and show queue change.
8. Trigger next/play/pause and explain host controls.

## 10-12 minute demo
Add:
- prejoin mood flow
- tri-language add flow
- Spotify reconnect UI path
- My Rooms resume flow
- Room settings update with real-time propagation

---

## 18. Troubleshooting Matrix

1. OAuth redirect mismatch
- Ensure `SPOTIFY_REDIRECT_URI` equals dashboard callback exactly.

2. Host not allowed / blocked host in dev
- Check `apps/client/vite.config.js` `allowedHosts` and active origin.

3. No tracks added / queue errors
- Inspect API response `reason`, `stage`, and `debug` fields from music routes.

4. Search failures under 429
- wait for cooldown; retry after a few seconds.

5. Phone cannot join via localhost link
- verify LAN origin or ngrok public URL path in QR modal output.

6. Playback does not start
- check host Spotify device availability and premium requirements.

7. Session looks stale
- clear local room session and rejoin.

---

## 19. Study Checklist (Before Viva / Interview)
- Can explain architecture in 60 seconds.
- Can describe why queue logic is complex and what problems it solves.
- Can explain token refresh + fallback chain clearly.
- Can explain prejoin flow and why it improves recommendation quality.
- Can explain tri-language strict pack behavior.
- Can discuss tradeoffs: in-memory speed vs persistence.
- Can propose next steps: persistence, testing, modularization.

---

## 20. Suggested Next Engineering Steps (From Analysis)
1. Persist room runtime state in Redis or Mongo snapshots.
2. Split `music.routes.js` into focused modules (queue, playback, token, providers).
3. Add integration tests for:
- queue add (normal + tri-language + rate-limit paths)
- vote auto-transition paths
- playback retry/fallback paths
4. Add observability counters for failure reasons and stage timings.
5. Rotate exposed ngrok token and avoid committing secret-like values.

---

This document is your technical study source of truth for this codebase revision.