# Step 02: Backend Room + Mood API (First Functional Slice)

## Objective
Implement the first functional backend slice so the app can:
1. Create a room
2. Join a room by code
3. Leave a room
4. Submit mood (manual or text-based detection)
5. Compute group vibe from participant moods

## Why This Step Matters
This creates the core interaction loop of your product before adding MongoDB, Spotify, and Socket.io realtime updates.

## Concepts Covered
- Express route modularization
- Input validation with Zod
- In-memory domain store for rapid prototyping
- Deterministic text classification (keyword-based mood detection)
- Group aggregation logic (dominant mood + energy score)

## Files Added
- apps/server/src/routes/rooms.routes.js
- apps/server/src/routes/moods.routes.js
- apps/server/src/data/store.js
- apps/server/src/utils/roomCode.js

## Files Updated
- apps/server/src/index.js
- apps/server/package.json

## Shared Contracts Used
- Imported `MOODS` from `@moodroom/shared` in backend logic for consistency.

## API Endpoints Implemented
### Rooms
- `POST /api/rooms`
  - Body: `{ name, theme, hostUser }`
  - Creates room and returns generated room code
- `POST /api/rooms/join`
  - Body: `{ code, userName }`
  - Adds user to room participants
- `GET /api/rooms/:roomId`
  - Returns room state
- `POST /api/rooms/:roomId/leave`
  - Body: `{ userName }`
  - Removes participant and updates vibe

### Mood
- `POST /api/rooms/:roomId/mood`
  - Body: `{ userName, mood? , text? }`
  - If `mood` is provided, source = manual
  - Else deterministic detection from `text`
  - Updates room vibe and returns confidence/source

## Deterministic Mood Detection (Current)
Simple keyword scoring per mood:
- happy
- chill
- sad
- hype
- focused

If no keywords match, fallback mood defaults to `chill` with medium confidence.

## Vibe Aggregation Logic
Stored per room:
- `moodsByUser`
- `vibe.dominantMood`
- `vibe.energy`
- `vibe.counts`

Energy is computed as weighted average over user moods:
- sad: 25
- chill: 50
- focused: 65
- happy: 75
- hype: 90

## Verification Run
Executed flow:
1. Create room
2. Join second user
3. Submit text mood: "just got out of a 3 hour exam and i am cooked"

Observed output summary:
- Room code generated
- Participants included host + joiner
- Mood detected as `sad`
- Dominant room mood became `sad`
- Energy updated to low score

## What You Learned
- How to establish a clean backend feature slice before DB integration
- Why schema validation should happen at route boundaries
- How mood detection and group aggregation can be iterated independently of UI

## Current Limitation
- Data is in-memory and resets on server restart

## Next Step
Build frontend route structure and connect create/join/mood interactions to these APIs, then start converting exact HTML screens into React components.
