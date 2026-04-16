# Mood-Based Collaborative Music Room - PPT Context Master

## Purpose
Use this file as a single source of truth to build a polished, technical, and presentation-ready slide deck.

This context is structured for:
- class presentations
- technical project defense
- resume/project walkthrough
- stakeholder-style product pitch

---

## 1. Presentation Positioning

## 1.1 Audience assumptions
You can tune depth depending on audience:
- non-technical panel: focus on problem, UX, live flow, impact
- mixed audience: include architecture + key technical challenges
- technical evaluator: include queue engine, token fallback, and resilience logic

## 1.2 Recommended deck duration
- 8-10 min: concise product + architecture + demo
- 12-15 min: include deep technical section + tradeoffs + roadmap

## 1.3 Core message to repeat
"This project is not just a playlist app. It is a real-time distributed room system with mood intelligence, multilingual queue balancing, and Spotify-failure resilience."

---

## 2. Slide-by-Slide Blueprint

## Slide 1 - Title
- Mood-Based Collaborative Music Room (MusicRoom)
- tagline: Real-time group listening shaped by collective mood
- team/member details

Speaker note:
- Introduce as full-stack real-time system, not only frontend UI.

## Slide 2 - Problem Statement
Talk points:
- group music sessions are chaotic
- queue collisions and repeats
- no shared mood intelligence
- unstable third-party playback integrations

Use visuals:
- before/after scenario
- pain point icons

## Slide 3 - Solution Overview
Show 5 pillars:
1. room-based collaboration
2. mood classification + quick mood input
3. vote-influenced queue
4. host playback control on Spotify
5. resilient fallback logic under errors

## Slide 4 - User Journey
Flow:
1. create/join room
2. mood selection (pre-join or in-room)
3. queue generation/add/search/link
4. voting and transitions
5. synchronized playback updates

## Slide 5 - Monorepo Structure
Show tree:
- `apps/client`
- `apps/server`
- `packages/shared`
- `docs/steps`
- `scripts/setup-public-ngrok.ps1`

Message:
- clean separation + shared contracts.

## Slide 6 - Tech Stack
Frontend:
- React 19, React Router, Vite, Axios, Socket.IO client

Backend:
- Node, Express 5, Socket.IO, Mongoose, Zod, JWT

Integrations:
- Spotify OAuth/playback/search
- optional Gemini API

## Slide 7 - System Architecture
Use diagram:

```mermaid
flowchart LR
  U[User Browser] --> C[React Client]
  C -->|REST| S[Express API]
  C -->|Socket.IO| SO[Socket.IO Server]
  S --> M[(MongoDB Users)]
  S --> R[(In-Memory Room Store)]
  S --> SP[Spotify Web API]
  S --> G[Gemini API optional]
  SO --> C
```

Message:
- dual channel architecture: REST for mutations + Socket snapshots for real-time state.

## Slide 8 - Authentication and Security
Include:
- password + Spotify registration flow
- guest session path
- access + refresh tokens
- refreshTokenVersion invalidation
- protected route groups (`/rooms`, `/music`, mood submission)

## Slide 9 - Real-Time Room State Model
Explain room object fields:
- participants
- moodsByUser
- vibe (dominantMood + energy)
- playback
- queue
- trackHistoryIds
- languageHistoryCounts

Note tradeoff:
- in-memory state gives low latency but no restart durability.

## Slide 10 - Mood Intelligence Pipeline
Pipeline:
1. manual mood normalization
2. deterministic text scoring (keywords + phrase rules + sentiment)
3. Gemini mood inference if key exists
4. confidence arbitration

Use this pseudo flow chart.

## Slide 11 - Queue Generation Engine
Show candidate ladder:
- curated mood seeds
- mood-language pools
- Gemini query rows
- search results
- recommendations
- fallback tracks

Then explain ranking factors:
- mood fit
- vote affinity
- language balance
- preview/tie-break

## Slide 12 - Tri-Language Strict Pack (EN-HI-KN)
Explain one-click strict mode:
- target exactly 3 tracks: English, Hindi, Kannada
- fallback and retry behavior
- explicit incomplete responses when strict fill fails

## Slide 13 - Playback Reliability Logic
Explain failures this module handles:
- expired host token
- no active Spotify device
- track unplayable
- rate-limited search

Show fallback chain:
- host refresh -> actor refresh -> app token (for discovery)

## Slide 14 - Voting Dynamics and Auto-Transitions
Explain:
- vote payload: dope/drop
- vote score reorder
- auto-skip on drop threshold
- auto-advance on unanimous/threshold dope

Threshold formulas:
- drop threshold = `-max(2, ceil(participants/2))`
- dope threshold = `max(2, participants)`

## Slide 15 - Frontend UX Highlights
Mention:
- prejoin mood flow
- optimistic next-track transitions
- cooldown UI for search anti-spam
- persistent Spotify status chip
- QR + LAN-aware share URL handling
- mobile-first responsive behavior

## Slide 16 - Deployment and Public Access
Show:
- local commands
- ngrok tunnel setup flow
- script automation (`setup-public-ngrok.ps1`)
- Spotify redirect URI synchronization requirement

## Slide 17 - Evolution Timeline (Steps 08-33)
Message:
- maturity came through iterative hardening
- many reliability guardrails were introduced by fixing real regressions

## Slide 18 - Tradeoffs, Risks, and Future Scope
Risks:
- in-memory room store
- large `music.routes.js` complexity
- limited automated tests

Roadmap:
- persistent room state (Redis/Mongo snapshots)
- modular route decomposition
- integration tests for queue/playback paths
- telemetry and analytics

## Slide 19 - Live Demo Plan
Show prepared sequence:
1. create room
2. join from second profile/device
3. mood selection
4. add queue (single + tri-language)
5. vote auto-transition
6. show reconnect/recovery behavior

## Slide 20 - Q&A Backup Slide
Put common technical questions and concise answers.

---

## 3. Architecture Narratives (Speaker Notes)

## 3.1 Why REST + Socket together?
- REST gives deterministic request/response and validation.
- Socket snapshots reduce UI drift in multi-user environments.
- This combination avoids stale frontends after concurrent updates.

## 3.2 Why in-memory room engine?
- very low mutation latency
- straightforward atomic object updates
- easier early-stage iteration

Tradeoff to acknowledge:
- backend restart clears active room runtime.

## 3.3 Why large fallback logic around Spotify?
Spotify integrations can fail due to:
- token expiry
- no active devices
- product restrictions
- regional/market restrictions
- temporary rate limits

Project response:
- token health checks
- refresh retries
- target-device fallback
- alternate track fallback
- structured error reasons for UI and debugging

---

## 4. Detailed Technical Context for PPT Appendix

## 4.1 API map (reference slide)
Auth:
- `POST /api/auth/guest`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/spotify/login`
- `GET /api/auth/spotify/callback`
- `GET /api/auth/me`
- `GET /api/auth/spotify-token`

Rooms:
- `POST /api/rooms`
- `POST /api/rooms/join`
- `GET /api/rooms/:roomId`
- `POST /api/rooms/:roomId/leave`
- `PATCH /api/rooms/:roomId/settings`

Mood:
- `POST /api/rooms/mood/classify`
- `POST /api/rooms/:roomId/mood`

Music:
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

## 4.2 Socket event map
From shared package:
- `room:join`
- `room:leave`
- `room:state`
- `queue:updated`
- `presence:updated`

Frontend primarily treats `room:state` as canonical snapshot.

## 4.3 Key frontend flows
- Auth callback stores access+refresh and fetches `/auth/me`
- Join/Create supports host creation and guest join
- Prejoin mood flow stores pending join details, then joins and submits mood
- Music room page handles optimistic UI, playback controls, cooldowns, and fallback notices

## 4.4 Key backend modules to mention
- `apps/server/src/data/store.js` (runtime room engine)
- `apps/server/src/routes/music.routes.js` (queue/playback resilience)
- `apps/server/src/routes/moods.routes.js` (mood pipeline)
- `apps/server/src/routes/auth.routes.js` (register/oauth/refresh)
- `apps/server/src/utils/spotify.js` (token freshness)

---

## 5. Milestone Timeline Digest (docs/steps)
Use this as a narrative arc slide.

- Step 08: QR LAN + playback and queue stabilization
- Step 09: now playing transition latency optimization
- Step 10: frontend rebrand and motion polish
- Step 11: network origin auto-redirect for phone access
- Step 12-13: public/ngrok setup and automation
- Step 14: root cleanup and documentation standardization
- Step 15-16: prejoin mood flow and phone-join reliability fixes
- Step 17-18: queue control, multilingual balancing, no-repeat, vote transition smoothing
- Step 19-21: home navigation recovery, my-rooms page, tri-language fix and routing reliability
- Step 22-24: instant initial seed, timeout recovery, reconnect CTA
- Step 25: persistent Spotify status chip
- Step 26-27: cover-art reliability and Spotify-only queue fidelity
- Step 28: tri-language queue recovery + auto-next improvements
- Step 29-31: 429 retry UX and visible cooldown indicators
- Step 32: dev websocket stability and port conflict cleanup
- Step 33: strict tri-language pack EN-HI-KN enforcement

Key message:
- the code is hardening-driven, not random complexity.

---

## 6. Metrics and Evidence Suggestions for Slides
If no hard telemetry exists yet, present measurable proxies:
- API success/failure rates during demo
- queue add latency before/after instant path
- reduction in duplicate/repeat tracks after history checks
- successful joins over LAN/QR/public URL
- rate-limit retries recovered vs failed

Label transparently as:
- measured
- estimated
- planned instrumentation

---

## 7. Risk Register for Defense Slide

1. In-memory room volatility
- risk: restart wipes active rooms
- mitigation: migrate room runtime to Redis/Mongo snapshots

2. Spotify dependency fragility
- risk: external API outages/rate limits
- mitigation: retries, fallback tracks, visible reconnect UX

3. Large route complexity
- risk: maintainability and onboarding cost
- mitigation: modular decomposition by concern

4. Security hygiene
- risk: exposed tokens/config in committed files
- mitigation: rotate tokens and enforce secret scanning

5. Test coverage gap
- risk: regression risk in queue/playback logic
- mitigation: integration tests for critical paths

---

## 8. Demo Preparation Checklist (Presentation Day)

Before session:
- ensure MongoDB running
- ensure server and client running
- verify Spotify callback URI matches active URL
- verify host Spotify account is premium and active on device
- keep one backup room code ready

Commands:
- `npm run install:all`
- `npm run start:server`
- `npm run start:client`
- optional public setup: `npm run setup:public`

Quick health checks:
- `GET /api/health`
- room create/join path working
- add-search and add-link tested once before live demo

---

## 9. Speaker Q&A Bank (PPT Backup)

Q: Why is this project resume-worthy?
A: It combines real-time systems, recommendation logic, OAuth/token lifecycle management, and production-style failure handling.

Q: What is technically hardest here?
A: Synchronizing queue/playback consistency while handling Spotify token/device/rate-limit failures across multiple users.

Q: What did you optimize most?
A: User-perceived latency and reliability: optimistic transitions, instant seed path, and controlled retry/cooldown behavior.

Q: What would you improve next?
A: Persistent room store, route modularization, and comprehensive integration testing.

---

## 10. Final Slide Closing Statement
"MusicRoom demonstrates how to build a user-friendly collaborative product on top of unreliable external systems by combining real-time architecture, defensive backend design, and iterative hardening."

---

Use this file directly to draft PPT content, speaker notes, and appendix slides.