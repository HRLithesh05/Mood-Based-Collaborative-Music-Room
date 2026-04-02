import { Navigate, Route, Routes } from "react-router-dom";
import JoinCreatePage from "./pages/JoinCreatePage.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import MoodSelectionPage from "./pages/MoodSelectionPage.jsx";
import MusicRoomPage from "./pages/MusicRoomPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/join-create" element={<JoinCreatePage />} />
      <Route path="/mood-selection/:roomId" element={<MoodSelectionPage />} />
      <Route path="/room/:roomId" element={<MusicRoomPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
