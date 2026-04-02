import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import { createServer } from "node:http";
import mongoose from "mongoose";
import morgan from "morgan";
import { Server } from "socket.io";
import { SOCKET_EVENTS } from "@moodroom/shared";
import { authenticateRequest } from "./middleware/auth.js";
import authRouter from "./routes/auth.routes.js";
import musicRouter from "./routes/music.routes.js";
import moodsRouter from "./routes/moods.routes.js";
import roomsRouter from "./routes/rooms.routes.js";

dotenv.config();

function validateServerEnvironment() {
  const requiredVars = [
    "CLIENT_URL",
    "JWT_SECRET",
    "MONGODB_URI",
    "SPOTIFY_CLIENT_ID",
    "SPOTIFY_CLIENT_SECRET",
    "SPOTIFY_REDIRECT_URI",
  ];

  const missing = requiredVars.filter((key) => !String(process.env[key] || "").trim());
  if (missing.length > 0) {
    console.error("Missing required server environment variables:", missing.join(", "));
    console.error("Update apps/server/.env before starting the API.");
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
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
  },
});

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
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
  res.status(200).json({
    app: "Mood Room",
    version: "0.1.0",
    mode: process.env.NODE_ENV || "development",
    message: "Server foundation ready with initial room and mood APIs.",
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
