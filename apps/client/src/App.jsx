import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AuthCallbackPage from "./pages/AuthCallbackPage";
import JoinCreatePage from "./pages/JoinCreatePage";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import MoodSelectionPage from "./pages/MoodSelectionPage";
import MusicRoomPage from "./pages/MusicRoomPage";
import RegisterPage from "./pages/RegisterPage";
import SpotifyEntryPage from "./pages/SpotifyEntryPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login/spotify" element={<SpotifyEntryPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/join-create" element={<JoinCreatePage />} />
        <Route path="/join" element={<JoinCreatePage />} />
        <Route path="/room/:roomId" element={<MusicRoomPage />} />
        <Route path="/mood-selection/:roomId" element={<MoodSelectionPage />} />
        <Route path="/music-room/:roomId" element={<MusicRoomPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
