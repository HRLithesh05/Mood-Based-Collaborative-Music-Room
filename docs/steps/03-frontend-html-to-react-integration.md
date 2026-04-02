# Step 03: Frontend HTML-to-React Conversion + Functional Wiring

## Objective
Convert the React frontend from placeholder layouts to source-inspired pages based on your provided HTML references, while preserving and improving working functionality with backend APIs.

## Why This Step Matters
This is the bridge between static design and working product behavior. The goal is not just a pretty UI, but a UI that triggers real room creation, join, mood submission, and room state retrieval.

## Concepts Covered
- Design-to-code conversion in React
- Route-driven page architecture
- API integration from user interactions
- Source-fidelity migration strategy
- Incremental enhancement: first backend works, then UI fidelity increases

## Files Updated
- apps/client/index.html
- apps/client/src/index.css
- apps/client/src/pages/LandingPage.jsx
- apps/client/src/pages/JoinCreatePage.jsx
- apps/client/src/pages/MoodSelectionPage.jsx
- apps/client/src/pages/MusicRoomPage.jsx

## What Was Implemented

### 1. Frontend Runtime Prepared for Design Fidelity
In `apps/client/index.html`:
- Added Google Fonts used in source files:
	- Plus Jakarta Sans
	- Manrope
- Added Material Symbols font
- Added Tailwind CDN with custom theme extension
- Added color tokens and font families aligned to source design language

This allows using source-style utility classes directly in React pages.

### 2. Global Styling Simplified for Converted Screens
In `apps/client/src/index.css`:
- Removed old handcrafted page system styles from prototype version
- Kept only global base resets and a few reusable effects:
	- `.material-symbols-outlined`
	- `.glass-card`
	- `.glow-primary`
	- `.glow-secondary`

This avoids style conflicts with utility-driven JSX conversion.

### 3. Landing Page Upgraded (Source-Inspired)
In `LandingPage.jsx`:
- Added fixed top app bar
- Added ambient background glows
- Added hero typography + badge + CTA sections
- Added mobile bottom nav block
- Kept functional CTA to navigate into room creation flow (`/join-create`)

### 4. Join/Create Page Converted + Functional
In `JoinCreatePage.jsx`:
- Replaced minimal form with source-inspired bento-style layout
- Preserved all core controls from provided design:
	- host name
	- room name
	- theme cards (chill/hype/study)
	- join name
	- room code input
	- recent rooms block
- Functional wiring kept intact:
	- `createRoom` API call
	- `joinRoom` API call
	- session persistence via `saveSession`
	- navigation to mood selection and room pages
- Added loading labels (`Launching...`, `Joining...`) and disabled states

### 5. Mood Selection Page Converted + Functional
In `MoodSelectionPage.jsx`:
- Converted into source-inspired hero + AI text box + quick select mood cards
- Kept text-driven AI detect flow using backend `submitMood`
- Added manual quick mood submission using same API endpoint
- Added detection result card with:
	- detected mood
	- confidence percent
	- source type
- Added button to proceed to room after detection

### 6. Music Room Page Converted + Interactive
In `MusicRoomPage.jsx`:
- Upgraded to source-inspired 3-column collaborative room layout:
	- Friends section
	- Now Playing + vote controls
	- Up Next queue with score cards
- Still fetches live room data from backend (`getRoom`)
- Added local queue vote interaction for front-end behavior simulation:
	- vote up/down adjusts counts
	- queue reorders by updated votes

## Functionality Status After Step 03

### Fully Functional
- Create room (backend)
- Join room by code (backend)
- Submit mood by text (backend deterministic classifier)
- Submit mood by quick buttons (manual mood)
- Load room details and participant list (backend)

### Simulated on Frontend for Now
- Queue ranking and vote updates are currently local UI state only
- Real-time sync via Socket.io is not yet connected in this step

## Commands Run
```powershell
npm run build:client
```

```powershell
$job = Start-Job -ScriptBlock { Set-Location "...\\apps\\server"; npm run start }
Invoke-RestMethod -Uri "http://localhost:5000/api/health"
Stop-Job $job
```

## Verification Performed
1. Frontend build passed successfully with Vite production build.
2. Backend health endpoint returned successful response after frontend migration.
3. API integration paths remained intact in converted pages.

## Tradeoffs and Notes
- Tailwind CDN is used for fast source-fidelity migration in development.
- For production hardening, this should later be moved to local Tailwind build configuration.
- The converted screens are source-inspired and functionally wired, but there is still room for pixel-level parity refinements against each light/dark HTML pair.

## What You Learned
- How to convert static design files into route-based React pages while preserving functionality.
- How to keep API wiring stable while performing major UI refactors.
- How to split implementation into functional core first, then visual fidelity pass.

## Next Step
Step 04 will implement backend persistence and realtime foundation:
1. Move in-memory room data to MongoDB models
2. Add Socket.io room channels for live presence and mood updates
3. Wire frontend room page to realtime events instead of local vote simulation
