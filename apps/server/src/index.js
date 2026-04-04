import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import morgan from "morgan";
import { Server } from "socket.io";
import { SOCKET_EVENTS } from "@moodroom/shared";
import { authenticateRequest } from "./middleware/auth.js";
import authRouter from "./routes/auth.routes.js";
import musicRouter from "./routes/music.routes.js";
import moodsRouter from "./routes/moods.routes.js";
import roomsRouter from "./routes/rooms.routes.js";

const currentFilePath = fileURLToPath(import.meta.url);
const currentDirPath = path.dirname(currentFilePath);

dotenv.config({
  path: path.resolve(currentDirPath, "../.env"),
});

function validateServerEnvironment() {
  const requiredVars = [
    "CLIENT_URL",
    "JWT_SECRET",
    "MONGODB_URI",
    "SPOTIFY_CLIENT_ID",
    "SPOTIFY_CLIENT_SECRET",
    "SPOTIFY_REDIRECT_URI",
  ];
  const placeholderValues = new Set([
    "replace-me",
    "your_spotify_client_id",
    "your_spotify_client_secret",
  ]);
  const spotifyVars = ["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET"];

  const missing = requiredVars.filter((key) => !String(process.env[key] || "").trim());
  const placeholders = spotifyVars.filter((key) => {
    const value = String(process.env[key] || "").trim().toLowerCase();
    return placeholderValues.has(value);
  });

  if (missing.length > 0) {
    console.error("Missing required server environment variables:", missing.join(", "));
    console.error("Update apps/server/.env before starting the API.");
    process.exit(1);
  }

  if (placeholders.length > 0) {
    console.error(
      "Spotify environment variables still use placeholder values:",
      placeholders.join(", "),
    );
    console.error(
      "Set real Spotify app credentials in apps/server/.env to avoid OAuth client_id invalid errors.",
    );
    process.exit(1);
  }
}

validateServerEnvironment();

const app = express();
const port = process.env.PORT || 5000;
const configuredClientUrl = process.env.CLIENT_URL || "http://localhost:5173";
const allowedOrigins = Array.from(
  new Set([
    configuredClientUrl,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]),
);

function isPrivateIpv4(hostname) {
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    return false;
  }

  const [a, b] = hostname.split(".").map((part) => Number(part));
  if (a === 10) {
    return true;
  }

  if (a === 192 && b === 168) {
    return true;
  }

  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }

  return false;
}

function getLanIpv4Host() {
  const nets = networkInterfaces();
  const names = Object.keys(nets);

  for (const name of names) {
    const addresses = nets[name] || [];
    for (const address of addresses) {
      if (!address || address.family !== "IPv4" || address.internal) {
        continue;
      }

      if (isPrivateIpv4(address.address)) {
        return address.address;
      }
    }
  }

  return "";
}

function getLanClientOrigin() {
  const lanHost = getLanIpv4Host();
  if (!lanHost) {
    return "";
  }

  try {
    const configured = new URL(configuredClientUrl);
    const protocol = configured.protocol || "http:";
    const port = configured.port ? `:${configured.port}` : "";
    return `${protocol}//${lanHost}${port}`;
  } catch {
    return `http://${lanHost}:5173`;
  }
}

function isLocalDevelopmentOrigin(origin) {
  try {
    const { hostname } = new URL(origin);
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
      return true;
    }

    return isPrivateIpv4(hostname);
  } catch {
    return false;
  }
}

function isAllowedOrigin(origin) {
  if (!origin) {
    return true;
  }

  if (allowedOrigins.includes(origin)) {
    return true;
  }

  return isLocalDevelopmentOrigin(origin);
}

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
  },
});

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
  }),
);
app.use(express.json());
app.use(morgan("dev"));
app.locals.io = io;

io.on("connection", (socket) => {
  socket.on(SOCKET_EVENTS.ROOM_JOIN, ({ roomId } = {}) => {
    if (roomId) {
      socket.join(roomId);
    }
  });

  socket.on(SOCKET_EVENTS.ROOM_LEAVE, ({ roomId } = {}) => {
    if (roomId) {
      socket.leave(roomId);
    }
  });
});

app.use("/api/auth", authRouter);
app.use("/api/rooms", authenticateRequest, roomsRouter);
app.use("/api/rooms", authenticateRequest, moodsRouter);
app.use("/api/music", authenticateRequest, musicRouter);

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "@moodroom/server",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/meta", (_req, res) => {
  const lanOrigin = getLanClientOrigin();
  res.status(200).json({
    app: "Mood Room",
    version: "0.1.0",
    mode: process.env.NODE_ENV || "development",
    message: "Server foundation ready with initial room and mood APIs.",
    clientUrl: configuredClientUrl,
    lanOrigin,
  });
});

app.use((_req, res) => {
  res.status(404).json({
    ok: false,
    message: "Route not found",
  });
});

async function startServer() {
  const mongoUri = process.env.MONGODB_URI;

  try {
    await mongoose.connect(mongoUri);
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed", error);
    process.exit(1);
  }

  httpServer.listen(port, () => {
    console.log(`Mood Room API running on http://localhost:${port}`);
  });
}

startServer();
