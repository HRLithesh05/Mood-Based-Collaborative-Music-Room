# Quick Start Guide

## 🚀 How to Run the Project

### Step 1: Activate New Frontend Files

**Windows CMD:**
```cmd
cd "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room\apps\client\src\pages"
if exist JoinCreatePage.jsx ren JoinCreatePage.jsx JoinCreatePage_OLD.jsx.bak
if exist MoodSelectionPage.jsx ren MoodSelectionPage.jsx MoodSelectionPage_OLD.jsx.bak
if exist MusicRoomPage.jsx ren MusicRoomPage.jsx MusicRoomPage_OLD.jsx.bak
ren JoinCreatePage_NEW.jsx JoinCreatePage.jsx
ren MoodSelectionPage_NEW.jsx MoodSelectionPage.jsx
ren MusicRoomPage_NEW.jsx MusicRoomPage.jsx
```

**Or use the activation script:**
```cmd
cd "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"
activate-frontend.bat
```

### Step 2: Start Backend Server

Open a terminal:
```bash
cd "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"
npm run dev:server
```

This will start the Express server on `http://localhost:5000`

### Step 3: Start Frontend (in a new terminal)

```bash
cd "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"
npm run dev:client
```

This will start Vite on `http://localhost:5173`

### Step 4: Open in Browser

Navigate to: **http://localhost:5173**

---

## 📱 For Phone Testing (Same Wi-Fi)

### Step 1: Find Your Local IP
```cmd
ipconfig
```
Look for "IPv4 Address" under your Wi-Fi adapter (e.g., `192.168.1.23`)

### Step 2: Update Environment Variables

**Backend** (`apps/server/.env`):
```env
SPOTIFY_REDIRECT_URI=http://192.168.1.23:5000/api/auth/spotify/callback
```

**Frontend** (`apps/client/.env`):
```env
VITE_API_URL=http://192.168.1.23:5000/api
VITE_SOCKET_URL=http://192.168.1.23:5000
```

### Step 3: Start with Host Flag
```bash
npm run start:client
```

### Step 4: Connect from Phone
Open browser on phone: `http://192.168.1.23:5173`

---

## ✅ Verification Checklist

After starting:
- [ ] Backend running on port 5000
- [ ] Frontend running on port 5173
- [ ] MongoDB running locally
- [ ] No console errors

---

## 🎯 Quick Test Flow

1. Open `http://localhost:5173`
2. Click "Get Started" or navigate to `/join-create`
3. Create a room (requires Spotify authentication)
4. Scan QR code or share room code
5. Join from another device/browser
6. Test real-time music playback

---

## 🐛 Troubleshooting

**Port already in use:**
```bash
# Find process on port 5173
netstat -ano | findstr :5173
# Kill process
taskkill /PID <PID> /F
```

**MongoDB not running:**
```bash
# Start MongoDB service
net start MongoDB
```

**Spotify OAuth errors:**
- Ensure redirect URI matches exactly in Spotify Dashboard
- Check `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` are set
