# Mood-Based Collaborative Music Room - Project Context

## 1. Project Identity

- Project: Mood-Based Collaborative Music Room
- UI Brand: MusicRoom
- Type: Full-stack real-time collaborative web app
- Core idea: Users join a room, submit mood, and collaboratively influence queue and playback in real time.

## 2. Product Goals

1. Real-time room collaboration
2. Mood-aware song recommendation and queueing
3. Spotify playback control with host-led device management
4. Reliable behavior under token expiry, rate limits, and network variability
5. Smooth local, LAN, and public tunnel access

## 3. Repository and Architecture

## Monorepo layout

- apps/client: React + Vite frontend
- apps/server: Express + Socket.IO backend
- packages/shared: shared constants and socket event contracts
- docs/steps: implementation history and milestone notes
- scripts/setup-public-ngrok.ps1: public setup automation

## Runtime architecture

1. Frontend sends REST mutations and fetch requests to backend.
2. Backend updates room state.
3. Backend broadcasts fresh room snapshots to all room participants over Socket.IO.
4. Host playback calls are routed through Spotify APIs.

## Data storage model

- Persistent: MongoDB user records
- In-memory: active room state (queue, playback, participants, mood map, vote state)

Implication:
- User auth/profile survives restarts.
- Active room state is optimized for low-latency updates but is not restart-durable.

## 4. Tech Stack

## Frontend

- React 19
- React Router 7
- Axios
- Socket.IO client
- html5-qrcode
- qrcode.react
- Vite 8

## Backend

- Node.js with ESM
- Express 5
- Socket.IO
- Mongoose
- JWT auth and refresh tokens
- bcryptjs
- zod validation
- helmet, cors, morgan

## Integrations

- Spotify OAuth and playback/search APIs
- Gemini API (optional intelligence for mood and query generation)
- ngrok (public URL sharing)

## 5. Setup and Execution

## Prerequisites

- Node.js 18+
- npm 9+
- MongoDB instance
- Spotify developer credentials
- Optional Gemini API key

## Main commands

From repository root:

```bash
npm run install:all
npm run start:server
npm run start:client
npm run build:client
```

Public setup automation:

```bash
npm run setup:public
npm run setup:public:env-only
```

Health endpoint:

```text
GET /api/health
```

## 6. Environment Variables

## Server env keys (apps/server/.env)

- PORT
- CLIENT_URL
- JWT_SECRET
- JWT_EXPIRES_IN
- JWT_REFRESH_SECRET (optional override)
- JWT_REFRESH_EXPIRES_IN (optional override)
- MONGODB_URI
- SPOTIFY_CLIENT_ID
- SPOTIFY_CLIENT_SECRET
- SPOTIFY_REDIRECT_URI
- SPOTIFY_SCOPE
- GEMINI_API_KEY or GOOGLE_API_KEY (optional)

## Client env keys (apps/client/.env)

- VITE_API_URL
- VITE_SOCKET_URL
- VITE_PUBLIC_APP_URL
- VITE_DISABLE_LAN_REDIRECT (optional)

## Startup guardrails

Server validates required env variables at startup and exits early if missing or if Spotify credentials are placeholders.

## 7. Authentication and Authorization

## Modes

1. Registered user flow
2. Guest user flow

## Registered flow

1. User registers with email/password.
2. Account is created in pending_spotify state.
3. User completes Spotify OAuth callback.
4. Account transitions to active.
5. Access and refresh tokens are issued.

## Guest flow

- Display-name based guest session can be created for low-friction joining.

## Token model

- Access token: short-to-medium lived JWT
- Refresh token: longer-lived JWT with refreshTokenVersion rotation

## Client behavior

- Axios request interceptor attaches access token.
- On 401, one refresh attempt is performed via /auth/refresh.
- On refresh failure, local auth is cleared.

## Protected surface

- Room, mood, and music routes are protected by JWT auth middleware.

## 8. API Surface

All routes below are under /api.

## Auth

- POST /auth/guest
- POST /auth/register
- POST /auth/login
- POST /auth/refresh
- POST /auth/logout
- GET /auth/spotify/login
- GET /auth/spotify/callback
- GET /auth/me
- GET /auth/spotify-token

## Rooms

- POST /rooms
- POST /rooms/join
- GET /rooms/:roomId
- POST /rooms/:roomId/leave
- PATCH /rooms/:roomId/settings

## Moods

- POST /rooms/mood/classify
- POST /rooms/:roomId/mood

## Music

- GET /music/:roomId/current-track
- POST /music/:roomId/queue/add
- POST /music/:roomId/queue/add-search
- POST /music/:roomId/queue/add-link
- DELETE /music/:roomId/queue/:trackId
- POST /music/:roomId/host-device
- POST /music/:roomId/play
- POST /music/:roomId/pause
- POST /music/:roomId/next
- POST /music/:roomId/volume
- POST /music/:roomId/vote

## 9. Real-Time Event Model

Shared contracts are in packages/shared.

## Primary room session events

- room:join
- room:leave
- room:state

Frontend primarily consumes room:state as the authoritative real-time snapshot.

## 10. Domain Model and State

## User model (Mongo)

Important fields:

- email
- passwordHash
- displayName
- registrationStatus (pending_spotify or active)
- spotifyId
- spotifyProduct
- spotifyAccessToken
- spotifyRefreshToken
- spotifyTokenExpiresAt
- refreshTokenVersion
- lastLoginAt

## Room model (in-memory)

Important runtime fields:

- id, code, name, theme
- hostUser, hostUserId
- host Spotify session fields
- participants
- moodsByUser
- vibe (dominant mood, energy, counts)
- playback state
- queue
- trackHistoryIds
- languageHistoryCounts

## 11. Mood Intelligence Pipeline

## Inputs

- Manual mood selection
- Free text mood input

## Resolution strategy

1. Manual mood is normalized and accepted if valid.
2. Deterministic text classifier scores candidate moods using:
   - keyword maps
   - phrase rules
   - sentiment deltas
3. Gemini classifier is used if key exists.
4. Confidence arbitration decides final mood when deterministic and Gemini differ.

## Output

- Normalized mood + confidence + source metadata

Supported mood set:

- happy
- chill
- sad
- hype
- focused
- romantic
- nostalgic
- angry

## 12. Queue and Recommendation Engine

## Queue add request shape

- strategy: mood or auto
- count: 1..10
- languagePlan: default or tri-language
- instant: optional fast path

## Candidate sources

1. Curated mood song catalog
2. Mood-language pools
3. Gemini-generated query rows (optional)
4. Spotify search results
5. Spotify recommendations
6. Fallback known-track pool

## Ranking influences

- Mood signal fit
- Vote affinity (liked/dropped artist signal)
- Language balancing
- Preview availability and tie-break jitter

## Duplicate and repeat control

- Current-track exclusion
- Queue-level duplicate exclusion
- History-window exclusion using trackHistoryIds

## Instant path

For single mood add under selected conditions, an instant path is used to reduce latency and avoid startup timeout behavior.

## 13. Tri-Language Strict Mode

## Goal

One action should target exactly 3 tracks in sequence:

1. English
2. Hindi
3. Kannada

## Implementation behavior

- Dedicated strict branch inside queue/add
- Bucket-specific seed and fallback querying
- Controlled retries under rate-limit pressure
- Explicit tri-language-incomplete response when strict fill fails

## 14. Voting and Playback Dynamics

## Vote contract

- vote payload expects dope or drop

## Effects

- Vote score influences queue ordering for non-current tracks
- Threshold logic can auto-advance current track

## Thresholds

- Drop threshold: negative max of 2 or ceiling(participants/2)
- Dope threshold: max of 2 or participant count

## Auto transition path

- Pause hint
- Advance room state
- Sync new current track to Spotify targets

## 15. Spotify Integration and Resilience

## OAuth

- login and callback flow under /auth/spotify/* routes

## Host playback pipeline

1. Resolve usable token and device
2. Attempt transfer/play on preferred and active targets
3. Retry on auth-expired or missing token conditions
4. Handle unplayable track with alternate selection

## Token fallback chain for discovery

- host user token
- actor user token
- app client-credentials token

## Structured failure reasons

Examples:

- spotify-auth-expired
- host-token-missing
- no-active-device
- premium-required
- spotify-rate-limited
- track-unplayable
- queue-no-unique-track
- tri-language-incomplete

## 16. Frontend UX and Flow Context

## Route map highlights

- / : landing
- /login, /register, /auth/callback
- /join-create and /join
- /mood-selection and /mood-selection/:roomId
- /room/:roomId
- /room/:roomId/settings
- /my-rooms

## Join and pre-join behavior

1. User enters name + room code.
2. Pending join is stored.
3. Mood is selected before room entry (prejoin mode).
4. Join request and mood submission complete the flow.

## Session behavior

- Session data is stored in local storage.
- My Rooms page allows rejoining active room quickly.

## Mobile and share behavior

- QR modal resolves shareable non-loopback URLs when possible.
- Runtime network-origin guard can redirect localhost browser to LAN origin.

## 17. Operations and Public Access

## Vite config context

- Dev proxy routes /api and /socket.io to backend
- allowedHosts includes ngrok host patterns

## Socket dev strategy

- Polling-only transport in dev mode to reduce websocket proxy instability noise

## Public setup script behavior

setup-public-ngrok.ps1 can:

1. Start server/client/ngrok if not already running
2. Read active ngrok tunnels
3. Update client and server env values
4. Print required Spotify callback URL

## 18. Implementation History Context

Project includes a detailed step-by-step history in docs/steps from step 08 to step 33.

Major progression themes:

1. LAN/QR and playback stability foundation
2. UX rebrand and motion quality
3. Public/ngrok setup automation
4. pre-join mood and join reliability
5. queue control, no-repeat policies, multilingual balancing
6. search rate-limit resilience and cooldown UX
7. strict tri-language pack enforcement

This history is important context for understanding why many guardrails and fallback branches exist in current code.

## 19. Current Constraints and Risks

1. In-memory room state is not restart-persistent.
2. Automated tests are limited in current snapshot.
3. Some root helper docs and scripts exist but are empty.
4. ngrok token appears in ngrok.yml and should be rotated for security if exposed.

## 20. Recommended Next Engineering Steps

1. Persist room runtime state to durable storage (MongoDB or Redis).
2. Add integration tests for queue/add, vote transitions, and tri-language strict path.
3. Add telemetry for queue-stage timing and Spotify failure reason frequency.
4. Introduce role-based queue management and audit-friendly event logs.
5. Expand CI checks for env validation and route-level contract integrity.

## 21. One-Page Technical Summary

Mood-Based Collaborative Music Room is a monorepo full-stack system combining React, Express, Socket.IO, and Spotify APIs to deliver synchronized group listening driven by mood inputs. It uses JWT auth (including refresh-token rotation), MongoDB user persistence, and an in-memory room engine for low-latency collaboration. The queue system blends curated mood seeds, multilingual pools, search and recommendation sources, and robust fallback mechanisms while enforcing anti-repeat constraints. Playback logic includes host device targeting, token-health retries, and vote-threshold auto-transitions. Project maturity is reflected in extensive iterative hardening documented across steps 08 through 33.
