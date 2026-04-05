export const MOOD_OPTIONS = [
  {
    value: "happy",
    label: "Happy",
    emoji: "😊",
    hoverClass: "group-hover:text-primary",
    description: "Bright, positive and upbeat",
  },
  {
    value: "chill",
    label: "Chill",
    emoji: "😌",
    hoverClass: "group-hover:text-secondary",
    description: "Calm, slow and relaxed",
  },
  {
    value: "sad",
    label: "Sad",
    emoji: "🌊",
    hoverClass: "group-hover:text-tertiary",
    description: "Reflective and emotional",
  },
  {
    value: "hype",
    label: "Hype",
    emoji: "🔥",
    hoverClass: "group-hover:text-error",
    description: "High-energy and pump-up",
  },
  {
    value: "focused",
    label: "Focused",
    emoji: "🧠",
    hoverClass: "group-hover:text-white",
    description: "Deep work concentration",
  },
  {
    value: "romantic",
    label: "Romantic",
    emoji: "💞",
    hoverClass: "group-hover:text-primary",
    description: "Warm, close and love-led",
  },
  {
    value: "nostalgic",
    label: "Nostalgic",
    emoji: "📼",
    hoverClass: "group-hover:text-secondary",
    description: "Throwback memory lane",
  },
  {
    value: "angry",
    label: "Angry",
    emoji: "😤",
    hoverClass: "group-hover:text-error",
    description: "Intense release and edge",
  },
];

export const MOOD_VALUES = MOOD_OPTIONS.map((mood) => mood.value);

export const MOOD_ALIASES = {
  calm: "chill",
  relaxed: "chill",
  study: "focused",
  focus: "focused",
  energetic: "hype",
  excited: "hype",
  love: "romantic",
  romance: "romantic",
  throwback: "nostalgic",
  retro: "nostalgic",
  rage: "angry",
  mad: "angry",
};

export const MOOD_META = {
  happy: { emoji: "😊", color: "text-primary", icon: "sentiment_satisfied" },
  chill: { emoji: "😌", color: "text-secondary", icon: "auto_awesome" },
  sad: { emoji: "🌊", color: "text-tertiary", icon: "favorite" },
  hype: { emoji: "🔥", color: "text-error", icon: "bolt" },
  focused: { emoji: "🧠", color: "text-white", icon: "psychology" },
  romantic: { emoji: "💞", color: "text-primary", icon: "favorite" },
  nostalgic: { emoji: "📼", color: "text-secondary", icon: "history" },
  angry: { emoji: "😤", color: "text-error", icon: "flash_on" },
};

export function normalizeMoodValue(value) {
  const raw = String(
    typeof value === "object" && value
      ? value.mood || value.value || value.label || ""
      : value || "",
  )
    .trim()
    .toLowerCase();

  if (!raw) {
    return "";
  }

  const mapped = MOOD_ALIASES[raw] || raw;
  if (MOOD_VALUES.includes(mapped)) {
    return mapped;
  }

  return "";
}

export function getMoodOption(value) {
  const normalized = normalizeMoodValue(value);
  return MOOD_OPTIONS.find((item) => item.value === normalized) || MOOD_OPTIONS[1];
}
