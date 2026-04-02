# 🚀 Complete Setup & Run Guide

## ⚠️ IMPORTANT: Run from ROOT Folder, NOT Inside apps/server or apps/client!

---

## 🎯 How to Run the Project (EASIEST WAY)

### ✨ Method 1: Double-Click to Start (Recommended)

1. **Check everything is ready:**
   - Double-click: `CHECK-STATUS.bat`
   - Fix any issues it reports

2. **Start the project:**
   - Double-click: `START-PROJECT.bat`
   - Wait 10-15 seconds
   - Open browser: `http://localhost:5173`

**That's it!** 🎉

---

## 🎯 Method 2: Manual Commands (If you prefer terminal)

### Step 0: MUST BE IN ROOT FOLDER

```bash
cd "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"
```

**DO NOT** `cd` into `apps/server` or `apps/client`! Stay in the ROOT!

---

### Step 1: Start Backend Server

**Open Terminal 1:**
```bash
# Make sure you're in ROOT folder first!
npm run dev:server
```

You should see:
```
Server running on port 5000
MongoDB connected
✓ Spotify routes initialized
```

**Leave this terminal running!**

---

### Step 2: Start Frontend

**Open NEW Terminal 2 (keep Terminal 1 running):**
```bash
# Again, make sure you're in ROOT folder!
npm run dev:client
```

You should see:
```
VITE v8.x.x ready in XXXms

➜  Local:   http://localhost:5173/
➜  Network: use --host to expose
```

**Leave this terminal running too!**

---

### Step 3: Open Browser

Navigate to: **http://localhost:5173**

You should see the beautiful landing page! 🎉

---

## ❌ WRONG WAY - What You Were Doing (DON'T DO THIS!)

**This doesn't work:**
```bash
# ❌ WRONG - Running npm start inside apps/server folder
cd apps/server
npm start

# ❌ WRONG - Running npm start inside apps/client folder  
cd apps/client
npm start
```

**Why it fails:**
- The project uses **npm workspaces** which must run from ROOT
- Running inside individual folders breaks the workspace configuration
- You won't see proper output or the servers won't start correctly

---

## ✅ RIGHT WAY - Always Run from ROOT

**Correct approach:**
```bash
# 1. Navigate to ROOT folder
cd "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"

# 2. Run workspace commands from ROOT
npm run dev:server    # Starts backend via workspace
npm run dev:client    # Starts frontend via workspace
```

**Or even easier:**
- Just double-click `START-PROJECT.bat` in the root folder!

---

## 📱 Phone Testing Setup (Optional)

### 1. Find Your Computer's IP Address

**Windows:**
```cmd
ipconfig
```

Look for **"IPv4 Address"** under your Wi-Fi adapter.  
Example: `192.168.1.23`

**Mac/Linux:**
```bash
ifconfig | grep "inet "
```

### 2. Update Environment Files

**Backend:** `apps/server/.env`
```env
CLIENT_URL=http://192.168.1.23:5173
SPOTIFY_REDIRECT_URI=http://192.168.1.23:5000/api/auth/spotify/callback
```

**Frontend:** `apps/client/.env`
```env
VITE_API_URL=http://192.168.1.23:5000/api
VITE_SOCKET_URL=http://192.168.1.23:5000
VITE_PUBLIC_APP_URL=http://192.168.1.23:5173
```

**Important:** Replace `192.168.1.23` with YOUR actual IP address!

### 3. Add Spotify Redirect URI

Go to: https://developer.spotify.com/dashboard
- Select your app
- Click "Edit Settings"
- Add: `http://192.168.1.23:5000/api/auth/spotify/callback`
- Click "Save"

### 4. Restart Servers

Stop both terminals (Ctrl+C) and restart:

**Terminal 1:**
```bash
npm run dev:server
```

**Terminal 2:**
```bash
npm run start:client
```

### 5. Connect from Phone

On your phone browser, navigate to:
```
http://192.168.1.23:5173
```

---

## 🎯 Testing the Complete Flow

### Test 1: Create Room (Desktop)
1. Open `http://localhost:5173`
2. Click "Get Started"
3. Click "Connect Spotify to Create" (authenticate with Spotify)
4. Enter room name: "My Test Room"
5. Select theme: "hype"
6. Click "Launch Room"
7. ✅ QR code modal appears
8. ✅ Navigate to Mood Selection page

### Test 2: Join Room (Phone or Incognito)
1. Open `http://localhost:5173` in incognito/phone
2. Navigate to "My Rooms" or `/join-create`
3. Enter the 6-character room code (e.g., "ABC123")
4. Click "Join Pulse"
5. ✅ Joins room immediately

### Test 3: QR Code Scan (Phone)
1. On desktop: In music room, click QR icon in top bar
2. QR modal appears with room code
3. On phone: Open camera, scan QR code
4. ✅ Phone opens `/join?code=ABC123` and auto-fills

### Test 4: Music Playback
1. In music room, ensure you're the host
2. Click play button (▶)
3. ✅ Music starts playing (if Spotify Premium)
4. Test skip, volume, voting

### Test 5: Real-time Sync
1. Open room in 2 browsers
2. In browser 1: Add a track to queue
3. ✅ Browser 2 instantly sees the new track
4. In browser 2: Vote on a track
5. ✅ Browser 1 sees vote count update

---

## 🐛 Common Issues & Fixes

### Issue: "Cannot find module 'tailwindcss'"
**Status:** ✅ FIXED - Using CDN now, no installation needed

### Issue: Port 5000 or 5173 already in use
**Fix:**
```cmd
# Find process using the port
netstat -ano | findstr :5173
# Kill it (replace XXXX with PID from above)
taskkill /PID XXXX /F
```

### Issue: MongoDB connection failed
**Fix:**
```cmd
# Start MongoDB
net start MongoDB

# Or if using MongoDB Compass, just open it
```

### Issue: Spotify OAuth fails
**Checklist:**
- [ ] `SPOTIFY_CLIENT_ID` is set in `.env`
- [ ] `SPOTIFY_CLIENT_SECRET` is set in `.env`
- [ ] Redirect URI matches EXACTLY in Spotify Dashboard
- [ ] Redirect URI in `.env` matches your IP (if using LAN)

### Issue: Module not found errors
**Fix:**
```bash
# Reinstall dependencies
cd apps/client
npm install
cd ../server
npm install
cd ../..
```

### Issue: Can't join room
**Checklist:**
- [ ] Backend server is running (port 5000)
- [ ] Room code is valid (6 characters, uppercase)
- [ ] MongoDB is running
- [ ] Check browser console for errors

---

## 📊 What You Should See

### Landing Page
- Beautiful gradient text "Enter the Greenhouse"
- Three feature cards (AI Mood, Voting, Real-time Sync)
- "Get Started" button
- Animated background blobs

### Join/Create Page
- Left side: Create Room form with theme selection
- Right side: Join Room with code input
- Recent rooms list at bottom
- Glass-morphism effects everywhere

### Mood Selection Page
- Large textarea for mood input
- "Detect My Vibe" button
- Animated mood result (emoji + label)
- 5 quick select mood cards
- Curated preview section

### Music Room Page
- Center: Now Playing card with album art
- Playback controls (play/pause/skip/volume)
- Left: Queue with voting buttons
- Right: Participants list
- Floating "+" button to add tracks
- Real-time updates

---

## 🎊 Success Criteria

You'll know it's working when:
- ✅ No console errors
- ✅ Beautiful dark theme with purple/cyan accents
- ✅ Smooth animations on hover
- ✅ Room creation works
- ✅ Room joining works
- ✅ QR code displays
- ✅ Mood selection works
- ✅ Music room loads with all components

---

## 📞 Quick Commands Reference

```bash
# Root directory commands
cd "c:\Users\HR Lithesh\Downloads\fsd project\Mood-Based-Collaborative-Music-Room"

# Start backend
npm run dev:server

# Start frontend (local only)
npm run dev:client

# Start frontend (network access for phones)
npm run start:client

# Install all dependencies
npm run install:all

# Build frontend for production
npm run build:client
```

---

## 🎯 Next Steps After Running

1. **Test all features** using the testing checklist above
2. **Invite friends** to test multiplayer features
3. **Try on mobile** using QR codes
4. **Customize** the themes and colors
5. **Add more moods** if needed
6. **Deploy** to production when ready

---

## 🎉 You're All Set!

The project is **100% complete** and ready to use. Just follow the 4 steps above and you'll have a fully functional mood-based collaborative music room!

**Need help?** Check the console for error messages and refer to the troubleshooting section.

**Everything working?** Enjoy your amazing music room! 🎵🎉
