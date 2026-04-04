# MusicRoom (Mood-Based Collaborative Music Room)
V1
MusicRoom is a real-time collaborative listening app where participants join a room, share mood signals, and control a Spotify-backed queue together.

## Overview

This project is a monorepo with:
- React + Vite frontend
- Express + Socket.IO backend
- MongoDB for persistence
- Spotify OAuth and playback integration

Core goals:
- Create/join rooms in real time
- Sync queue, votes, playback state, and participants
- Seed mood-aware song sets by default
- Support local, LAN, and ngrok-based public access

## Features

- Real-time room state updates over Socket.IO
- Host-controlled Spotify playback
- Queue add by mood, search, and direct Spotify link
- Vote-based queue shaping (dope/drop)
- QR-based room sharing
- LAN-friendly and ngrok-friendly URL handling
- Mood-based default queue seeding for new rooms

## Tech Stack

- Frontend: React, Vite, React Router
- Backend: Node.js, Express, Socket.IO
- Database: MongoDB + Mongoose
- Auth: JWT + Spotify OAuth
- Tooling: npm workspaces

## Repository Structure

```text
apps/
	client/   # React + Vite frontend
	server/   # Express + Socket.IO API
packages/
	shared/   # shared constants/contracts
docs/
	steps/    # implementation notes
scripts/
	setup-public-ngrok.ps1
```

## Prerequisites

- Node.js 18+
- npm 9+
- MongoDB running locally (or accessible URI)
- Spotify Developer App

## Environment Setup

### Server env

Create apps/server/.env and set real credentials.

Required keys:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace-me
JWT_EXPIRES_IN=7d
MONGODB_URI=mongodb://localhost:27017/mood-room
SPOTIFY_CLIENT_ID=replace-me
SPOTIFY_CLIENT_SECRET=replace-me
SPOTIFY_REDIRECT_URI=http://127.0.0.1:5000/api/auth/spotify/callback
SPOTIFY_SCOPE=user-read-email user-read-private streaming user-modify-playback-state user-read-playback-state user-read-currently-playing
```

### Client env

Create apps/client/.env.

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
VITE_PUBLIC_APP_URL=http://localhost:5173
```

## Local Development

Install dependencies from repository root:

```bash
npm run install:all
```

Run backend (terminal 1):

```bash
npm run start:server
```

Run frontend (terminal 2):

```bash
npm run start:client
```

Open:

```text
http://localhost:5173
```

## Public Access with ngrok

This repo is configured for one public frontend tunnel, with Vite proxying /api and /socket.io to the backend.

1. Install local ngrok dependency (once):

```bash
npm install -D ngrok
```

2. Add ngrok authtoken (once):

```bash
npx ngrok config add-authtoken <YOUR_TOKEN> --config "./ngrok.yml"
```

3. Run app:

```bash
npm run start:server
npm run start:client
```

4. Start tunnel:

```bash
npx ngrok start --all --config "./ngrok.yml"
```

5. Sync env URLs from active tunnel:

```bash
npm run setup:public:env-only
```

6. In Spotify Dashboard, set Redirect URI exactly to:

```text
https://<your-ngrok-domain>/api/auth/spotify/callback
```

## Available Scripts (Root)

- npm run install:all
- npm run start:server
- npm run start:client
- npm run build:client
- npm run setup:public
- npm run setup:public:env-only

## Troubleshooting

- redirect_uri not matching configuration
	- Ensure Spotify Redirect URI exactly matches SPOTIFY_REDIRECT_URI in apps/server/.env

- Route not found on ngrok root
	- Ensure ngrok forwards to frontend (port 5173), not backend

- Blocked request host not allowed in Vite
	- Ensure allowedHosts in apps/client/vite.config.js includes ngrok host patterns

- ngrok ERR_NGROK_4018
	- Verify account and set real authtoken in ngrok.yml

## Security Notes

- Do not commit real secrets in .env files
- Rotate tokens if accidentally exposed

## License

ISC