# How To Run (Public + Local)

## One-command Public Setup (ngrok)

1. Install ngrok and login once:
	- `npm install -D ngrok`
	- `npx ngrok config add-authtoken <YOUR_NGROK_TOKEN>`
2. From project root, run:
	- `npm run setup:public`

This command will:
- start backend (port 5000) if needed
- start frontend (port 5173) if needed
- start ngrok frontend tunnel from `ngrok.yml`
- route `/api` and `/socket.io` through Vite proxy to backend
- auto-update env URLs in:
  - `apps/client/.env`
  - `apps/server/.env`

After it prints URLs, add this callback URL in Spotify Dashboard Redirect URIs:
- `<YOUR_FRONTEND_NGROK_URL>/api/auth/spotify/callback`

## Local-only Run

1. `npm run start:server`
2. `npm run start:client`
