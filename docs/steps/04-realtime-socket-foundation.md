# Step 04: Realtime Socket Foundation (Server + Client Live Room Sync)

## Objective
Introduce the first end-to-end realtime layer so room changes (join/leave/mood updates) can be pushed live to connected clients instead of relying only on polling or manual refresh.

## Why This Step Matters
Your app concept is collaborative by nature. Without realtime, participants do not feel connected. This step creates the communication backbone needed for:
- live participant presence
- live mood/vibe updates
- future queue/vote synchronization

## Concepts Covered
- Express + HTTP server composition
- Socket.IO server setup with CORS
- Room-scoped websocket channels
- Broadcasting server state from API route handlers
- Frontend socket lifecycle management in React
- Shared event contracts between backend and frontend

## Files Updated
- apps/server/src/index.js
- apps/server/src/routes/rooms.routes.js
- apps/server/src/routes/moods.routes.js
- apps/client/src/lib/api.js
- apps/client/src/pages/MusicRoomPage.jsx

## Files Added
- apps/client/src/lib/socket.js

## Dependencies Added
- `socket.io-client` in `apps/client`
- `@moodroom/shared` added to `apps/client` dependencies for shared socket event constants

## What Was Implemented

### 1. Server Socket Bootstrap
In `apps/server/src/index.js`:
- Added `createServer` from Node HTTP.
- Added Socket.IO `Server` instance with CORS aligned to `CLIENT_URL`.
- Attached `io` instance to `app.locals.io` for use inside route handlers.
- Added socket listeners for:
  - `room:join` to join room channel
  - `room:leave` to leave room channel
- Switched from `app.listen(...)` to `httpServer.listen(...)`.

### 2. Realtime Emission from Room APIs
In `apps/server/src/routes/rooms.routes.js`:
- Imported shared `SOCKET_EVENTS` constants.
- After successful room create/join/leave operations, emit `room:state` to the room channel.
- Included a small `reason` field to explain why the push happened:
  - `room-created`
  - `room-joined`
  - `room-left`

### 3. Realtime Emission from Mood API
In `apps/server/src/routes/moods.routes.js`:
- Imported `SOCKET_EVENTS`.
- After successful mood submit and vibe recomputation, emitted `room:state` with reason `mood-updated`.

This means any connected client in that room receives the latest room object immediately.

### 4. Client Socket Utility
Added `apps/client/src/lib/socket.js`:
- Centralized socket creation (`getSocket`) and cleanup (`closeSocket`).
- Supports `VITE_SOCKET_URL` override.
- Falls back to deriving socket base URL from `VITE_API_URL` by stripping `/api`.

### 5. Music Room Realtime Subscription
In `apps/client/src/pages/MusicRoomPage.jsx`:
- Imported shared event constants (`SOCKET_EVENTS`).
- On mount:
  - create/get socket
  - emit `room:join`
  - subscribe to `room:state`
  - still fetch initial room state via REST for deterministic first render
- On realtime updates:
  - update `room` state when payload room ID matches current route room
  - clear transient error state
- On unmount:
  - emit `room:leave`
  - unsubscribe socket handler
  - attempt `POST /rooms/:roomId/leave` for server participant cleanup
  - close socket connection
- Added small "Live Sync Active" indicator in UI.

### 6. Client API Expansion
In `apps/client/src/lib/api.js`:
- Added `leaveRoom(roomId, payload)` API helper used by cleanup flow.

## Verification Commands Run
```powershell
npm run build:client
```

```powershell
$job = Start-Job -ScriptBlock { Set-Location '.../apps/server'; npm run start }
Start-Sleep -Seconds 2
$health = Invoke-RestMethod -Uri 'http://localhost:5000/api/health'
$created = Invoke-RestMethod -Method Post -Uri 'http://localhost:5000/api/rooms' -ContentType 'application/json' -Body '{"name":"Realtime Test","theme":"hype","hostUser":"HostOne"}'
$joined = Invoke-RestMethod -Method Post -Uri 'http://localhost:5000/api/rooms/join' -ContentType 'application/json' -Body ('{"code":"' + $created.room.code + '","userName":"GuestOne"}')
$mood = Invoke-RestMethod -Method Post -Uri ('http://localhost:5000/api/rooms/' + $created.room.id + '/mood') -ContentType 'application/json' -Body '{"userName":"GuestOne","text":"energetic and pumped"}'
Stop-Job $job
Receive-Job $job -Keep | Out-Null
Remove-Job $job
```

## Verification Results
- Client build passed successfully.
- Backend health endpoint returned `ok: true`.
- End-to-end room flow succeeded:
  - room created
  - user joined
  - mood submitted
  - dominant mood updated to `hype`
  - energy updated to `90`

## Current Limitations
- Queue voting is still local UI state in the frontend and is not yet synchronized over sockets.
- Socket handshake does not yet include auth/session validation.
- Persistence is still in-memory; restart still resets room state.

## What You Learned
- How to integrate Socket.IO into an existing Express app without breaking REST routes.
- How to trigger realtime pushes from backend domain operations.
- Why route handlers are a practical first place to emit socket events during early architecture phases.
- How to manage socket lifecycle safely in React components.

## Next Step
Step 05 should move room and mood state to MongoDB while preserving the same socket event contract (`room:state`) so frontend realtime behavior remains stable during persistence migration.
