# Mood-Based-Collaborative-Music-Room

A real-time collaborative music platform with AI mood detection, Spotify integration, and synchronized playback.

---

## 🚀 Quick Start (UPDATED - EASIEST WAY!)

### ⚡ Method 1: Double-Click to Start

1. **Check Status:** Double-click `CHECK-STATUS.bat` in root folder
2. **Start Project:** Double-click `START-PROJECT.bat` in root folder  
3. **Open Browser:** Go to `http://localhost:5173`

### 💻 Method 2: Command Line

**⚠️ IMPORTANT: Run from ROOT folder, NOT inside apps/server or apps/client!**

```bash
# Navigate to project root
cd "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"

# Terminal 1: Start backend
npm run dev:server

# Terminal 2: Start frontend (open new terminal)
npm run dev:client
```

Then open `http://localhost:5173` in your browser.

---

## ❌ Common Mistake - DON'T Do This!

```bash
# ❌ WRONG - Running inside individual folders
cd apps/server
npm start    # This won't work!

cd apps/client  
npm start    # This won't work either!
```

The project uses **npm workspaces** and must be run from the ROOT folder!

---

## 📚 Documentation

- **START_HERE.md** - Quick reference & error fixes
- **HOW_TO_RUN.md** - Complete guide with troubleshooting
- **IMPLEMENTATION_COMPLETE.md** - Technical documentation

---

### 1) Install dependencies

```bash
npm run install:all
```

### 2) Configure environments

Create server env from `apps/server/.env.example`:

```bash
PORT=5000
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
MONGODB_URI=mongodb://localhost:27017/mood-room
SPOTIFY_CLIENT_ID=replace-me
SPOTIFY_CLIENT_SECRET=replace-me
SPOTIFY_REDIRECT_URI=http://127.0.0.1:5000/api/auth/spotify/callback
SPOTIFY_SCOPE=user-read-email user-read-private streaming user-modify-playback-state user-read-playback-state user-read-currently-playing
OPENAI_API_KEY=replace-me
```

For phone login on the same Wi-Fi, set `SPOTIFY_REDIRECT_URI` to your laptop LAN IP (example `http://192.168.1.23:5000/api/auth/spotify/callback`) and add that exact URI in your Spotify app dashboard redirect whitelist.

Create client env from `apps/client/.env.example`:

```bash
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
VITE_PUBLIC_APP_URL=http://localhost:5173
```

For phone testing on the same Wi-Fi, replace `localhost` with your laptop LAN IP in all three values (example `192.168.1.23`).

### 3) Start backend and frontend

Backend:

```bash
npm run dev:server
```

Frontend:

```bash
npm run dev -w apps/client
```

For LAN/mobile access, run:

```bash
npm run start:client
```

### 4) Preflight checks

1. Ensure MongoDB is running before backend boot.
2. Check API health: `GET http://localhost:5000/api/health`.
3. Open client: `http://localhost:5173`.

## Notes on Authentication

Registration requires Spotify completion before account activation.
Returning users can still sign in with email/password (hybrid auth).