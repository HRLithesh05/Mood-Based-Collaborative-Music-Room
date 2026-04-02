# Mood Room (NEW)

Rebuilt version of your project with frontend aligned to the dark HTML references.

## What this rebuild includes

- Dark-mode UI aligned to reference pages:
	- Landing: landing_page_dark.html
	- Join/Create: join_create_dark.html
	- Mood Selection: mood_selection_dark.html
	- Music Room: music_room_dark.html
- Guest auth with JWT so app boots without Spotify dependency
- Create or join room with a 6-character code
- Mood submission (text or quick select)
- Realtime room synchronization over Socket.IO
- Queue actions: vote, play/pause, next, volume, add tracks

## Run from this folder

```bash
cd NEW
npm install
npm run dev:server
```

In a second terminal:

```bash
cd NEW
npm run dev:client
```

Open http://localhost:5173

## Environment (optional)

Create `apps/server/.env`:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace-with-a-secret
```

This rebuild works even without `.env` using safe development defaults.

## Notes

- This NEW folder is intentionally isolated from your old project so existing files stay untouched.
- If you want, the same dark UI parity can be applied back into your original apps/client code after you verify NEW.
