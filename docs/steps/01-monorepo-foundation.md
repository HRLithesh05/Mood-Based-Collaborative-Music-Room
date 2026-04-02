# Step 01: Monorepo Foundation Setup

## Objective
Set up a production-style monorepo foundation for the Mood Room MERN project so frontend, backend, and shared contracts can evolve together.

## Why This Step Matters
A monorepo helps keep client and server in sync, especially for shared constants and event contracts used by realtime features.

## Concepts Covered
- npm workspaces
- Monorepo folder architecture
- Express server bootstrap basics
- Shared contracts package
- Environment variable templates
- Health-check based service verification

## Folder Structure Created
```text
apps/
  client/            # React (Vite)
  server/            # Express API
packages/
  shared/            # Shared constants/contracts
  
docs/
  steps/             # Study notes for each implementation step
```

## Commands Run
```powershell
npm init -y
npm pkg set private=true
npm pkg set workspaces[0]=apps/*
npm pkg set workspaces[1]=packages/*

npx create-vite@latest apps/client --template react

# Backend workspace setup
npm install -w @moodroom/server express cors dotenv mongoose socket.io jsonwebtoken bcryptjs zod express-rate-limit helmet morgan
npm install -D -w @moodroom/server nodemon
```

## Files Added
- apps/server/src/index.js
- apps/server/.env.example
- packages/shared/src/index.js

## Key Code Notes
### `apps/server/src/index.js`
- Initializes Express with:
  - `helmet` for security headers
  - `cors` for frontend access
  - `express.json()` for JSON payloads
  - `morgan` for request logging
- Adds starter endpoints:
  - `GET /api/health`
  - `GET /api/meta`

### `packages/shared/src/index.js`
- Centralized constants for:
  - moods
  - room themes/status
  - vote types
  - socket event names

## Verification Performed
1. Started backend with nodemon
2. Called health endpoint

```powershell
Invoke-RestMethod -Uri http://localhost:5000/api/health
```

Observed response:
```json
{
  "ok": true,
  "service": "@moodroom/server",
  "timestamp": "..."
}
```

## Issues Encountered and Fixes
- `create-vite` initially entered interactive mode unexpectedly.
- Fix: reran with explicit non-interactive command and verified scaffold completion.

## What You Learned
- How npm workspaces tie multiple packages under one root project
- How to bootstrap a backend that is immediately testable via health endpoints
- Why shared constants reduce drift between frontend and backend

## Next Step
Implement functional backend API slice for room creation, joining, leaving, and mood submission (initially in-memory, then move to MongoDB models).
