import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import AuthCallbackPage from "./pages/AuthCallbackPage";
import JoinCreatePage from "./pages/JoinCreatePage";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import MoodSelectionPage from "./pages/MoodSelectionPage";
import MyRoomsPage from "./pages/MyRoomsPage";
import MusicRoomPage from "./pages/MusicRoomPage";
import RoomSettingsPage from "./pages/RoomSettingsPage";
import RegisterPage from "./pages/RegisterPage";
import SpotifyEntryPage from "./pages/SpotifyEntryPage";
import { resolvePreferredNetworkOrigin } from "./lib/runtime";

function NetworkOriginGuard() {
  useEffect(() => {
    if (String(import.meta.env.VITE_DISABLE_LAN_REDIRECT || "").toLowerCase() === "true") {
      return;
    }

    let cancelled = false;

    const maybeRedirect = async () => {
      const nextOrigin = await resolvePreferredNetworkOrigin();
      if (cancelled || !nextOrigin || typeof window === "undefined") {
        return;
      }

      const currentOrigin = String(window.location.origin || "").replace(/\/$/, "");
      if (!currentOrigin || currentOrigin === nextOrigin) {
        return;
      }

      const nextUrl = `${nextOrigin}${window.location.pathname}${window.location.search}${window.location.hash}`;
      window.location.replace(nextUrl);
    };

    maybeRedirect();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <div key={`${location.pathname}${location.search}`} className="route-screen">
      <Routes location={location}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login/spotify" element={<SpotifyEntryPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/join-create" element={<JoinCreatePage />} />
        <Route path="/my-rooms" element={<MyRoomsPage />} />
        <Route path="/join" element={<JoinCreatePage />} />
        <Route path="/mood-selection" element={<MoodSelectionPage />} />
        <Route path="/room/:roomId" element={<MusicRoomPage />} />
        <Route path="/room/:roomId/settings" element={<RoomSettingsPage />} />
        <Route path="/mood-selection/:roomId" element={<MoodSelectionPage />} />
        <Route path="/music-room/:roomId" element={<MusicRoomPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <NetworkOriginGuard />
      <AnimatedRoutes />
    </BrowserRouter>
  );
}

export default App;
