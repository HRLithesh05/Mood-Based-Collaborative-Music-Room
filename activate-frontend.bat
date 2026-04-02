@echo off
REM Activation Script for New React Frontend (Windows)

echo 🚀 Activating new React frontend components...

cd apps\client\src\pages

REM Backup old versions
echo 📦 Backing up old files...
if exist JoinCreatePage.jsx ren JoinCreatePage.jsx JoinCreatePage_OLD.jsx.bak
if exist MoodSelectionPage.jsx ren MoodSelectionPage.jsx MoodSelectionPage_OLD.jsx.bak
if exist MusicRoomPage.jsx ren MusicRoomPage.jsx MusicRoomPage_OLD.jsx.bak

REM Activate new versions
echo ✨ Activating new versions...
ren JoinCreatePage_NEW.jsx JoinCreatePage.jsx
ren MoodSelectionPage_NEW.jsx MoodSelectionPage.jsx
ren MusicRoomPage_NEW.jsx MusicRoomPage.jsx

echo ✅ Frontend activation complete!
echo.
echo Next steps:
echo 1. cd apps\client ^&^& npm install
echo 2. npm run dev:server (in one terminal)
echo 3. npm run dev:client (in another terminal)
echo.
echo For mobile testing (same Wi-Fi):
echo npm run start:client

pause
