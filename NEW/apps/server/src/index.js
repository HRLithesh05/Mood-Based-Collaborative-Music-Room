import { createServer } from "http";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { Server } from "socket.io";
import { SOCKET_EVENTS } from "@new/shared";
import { authenticateRequest } from "./middleware/auth.js";
import authRoutes from "./routes/auth.routes.js";
import moodsRoutes from "./routes/moods.routes.js";
import musicRoutes from "./routes/music.routes.js";
import roomsRoutes from "./routes/rooms.routes.js";

dotenv.config();

const app = express();
const httpServer = createServer(app);
const port = Number(process.env.PORT || 5000);
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

app.use(cors({ origin: [clientUrl, "http://localhost:5173", "http://127.0.0.1:5173"] }));
app.use(express.json({ limit: "1mb" }));

const io = new Server(httpServer, {
  cors: {
    origin: [clientUrl, "http://localhost:5173", "http://127.0.0.1:5173"],
  },
});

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

app.get("/api/health", (_req, res) => {
  return res.status(200).json({
    ok: true,
    service: "mood-room-new-server",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/rooms", authenticateRequest, roomsRoutes);
app.use("/api/rooms", authenticateRequest, moodsRoutes);
app.use("/api/music", authenticateRequest, musicRoutes);

httpServer.listen(port, () => {
  console.log(`API running at http://localhost:${port}`);
});
