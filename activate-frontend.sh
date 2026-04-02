#!/bin/bash
# Activation Script for New React Frontend

echo "🚀 Activating new React frontend components..."

cd "apps/client/src/pages"

# Backup old versions
echo "📦 Backing up old files..."
mv JoinCreatePage.jsx JoinCreatePage_OLD.jsx.bak 2>/dev/null || true
mv MoodSelectionPage.jsx MoodSelectionPage_OLD.jsx.bak 2>/dev/null || true
mv MusicRoomPage.jsx MusicRoomPage_OLD.jsx.bak 2>/dev/null || true

# Activate new versions
echo "✨ Activating new versions..."
mv JoinCreatePage_NEW.jsx JoinCreatePage.jsx
mv MoodSelectionPage_NEW.jsx MoodSelectionPage.jsx
mv MusicRoomPage_NEW.jsx MusicRoomPage.jsx

echo "✅ Frontend activation complete!"
echo ""
echo "Next steps:"
echo "1. cd apps/client && npm install"
echo "2. npm run dev:server (in one terminal)"
echo "3. npm run dev:client (in another terminal)"
echo ""
echo "For mobile testing (same Wi-Fi):"
echo "npm run start:client"
