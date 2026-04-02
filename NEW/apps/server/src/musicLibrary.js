export const TRACKS_BY_MOOD = {
  happy: [
    { id: "hpy-1", name: "Sunlight Parade", artist: "Neon Atlas", durationMs: 196000 },
    { id: "hpy-2", name: "Glow Runner", artist: "Pulse Arcade", durationMs: 183000 },
    { id: "hpy-3", name: "Smile Frequency", artist: "Blue Harbor", durationMs: 207000 },
    { id: "hpy-4", name: "Weekend Bloom", artist: "Mira Vale", durationMs: 189000 },
  ],
  chill: [
    { id: "chl-1", name: "Midnight Plants", artist: "Lo Tide", durationMs: 224000 },
    { id: "chl-2", name: "Soft Rain Window", artist: "Kai Nori", durationMs: 211000 },
    { id: "chl-3", name: "Afterglow Study", artist: "Paper Sky", durationMs: 238000 },
    { id: "chl-4", name: "Quiet Streets", artist: "Nora Bay", durationMs: 202000 },
  ],
  sad: [
    { id: "sad-1", name: "Glass Letters", artist: "Aster Lane", durationMs: 243000 },
    { id: "sad-2", name: "Long Evening", artist: "Vela Home", durationMs: 231000 },
    { id: "sad-3", name: "Faded Blue", artist: "June Harbor", durationMs: 218000 },
    { id: "sad-4", name: "Cloud Journal", artist: "North Echo", durationMs: 227000 },
  ],
  hype: [
    { id: "hyp-1", name: "Signal Drop", artist: "Metro Volt", durationMs: 174000 },
    { id: "hyp-2", name: "Overdrive City", artist: "Kinetic Kid", durationMs: 168000 },
    { id: "hyp-3", name: "Crowd Ignite", artist: "Rift Nine", durationMs: 181000 },
    { id: "hyp-4", name: "Night Sprint", artist: "Aria Flux", durationMs: 176000 },
  ],
  focused: [
    { id: "foc-1", name: "Deep Work Loop", artist: "Mono Field", durationMs: 255000 },
    { id: "foc-2", name: "Clean Desk", artist: "Silent Grid", durationMs: 248000 },
    { id: "foc-3", name: "Clarity Lines", artist: "Delta Shade", durationMs: 262000 },
    { id: "foc-4", name: "Fine Detail", artist: "Kilo North", durationMs: 241000 },
  ],
};

export function allTracks() {
  return Object.values(TRACKS_BY_MOOD).flat();
}
