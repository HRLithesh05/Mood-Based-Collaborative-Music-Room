import express from "express";
import { z } from "zod";
import { SOCKET_EVENTS } from "@moodroom/shared";
import {
  advanceToNextTrack,
  addTrackToQueue,
  getRoomById,
  removeTrackFromQueue,
  setHostPlaybackDevice,
  setPlaybackState,
  syncRoomHostSpotifySession,
  toPublicRoom,
  voteTrack,
} from "../data/store.js";
import { ensureFreshSpotifySessionForUser } from "../utils/spotify.js";

const router = express.Router();
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const CORE_LANGUAGE_BUCKETS = ["english", "hindi", "kannada"];
const SPOTIFY_APP_TOKEN_SKEW_MS = 30_000;

let spotifyAppTokenCache = {
  accessToken: "",
  expiresAt: 0,
};

const moodToGenres = {
  happy: ["pop", "dance", "happy"],
  chill: ["ambient", "sleep", "study"],
  sad: ["acoustic", "sad", "piano"],
  hype: ["edm", "hip-hop", "party"],
  focused: ["study", "piano", "jazz"],
  study: ["study", "piano", "jazz"],
  romantic: ["r-n-b", "acoustic", "soul"],
  nostalgic: ["rock", "disco", "soul"],
  angry: ["metal", "rock", "punk"],
};

const fallbackTracksByMood = {
  happy: {
    id: "0VjIjW4GlUZAMYd2vXMi3b",
    name: "Blinding Lights",
    artist: "The Weeknd",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:0VjIjW4GlUZAMYd2vXMi3b",
    spotifyUrl: "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b",
  },
  chill: {
    id: "2takcwOaAZWiXQijPHIx7B",
    name: "Sunset Lover",
    artist: "Petit Biscuit",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:2takcwOaAZWiXQijPHIx7B",
    spotifyUrl: "https://open.spotify.com/track/2takcwOaAZWiXQijPHIx7B",
  },
  sad: {
    id: "4uLU6hMCjMI75M1A2tKUQC",
    name: "Never Gonna Give You Up",
    artist: "Rick Astley",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:4uLU6hMCjMI75M1A2tKUQC",
    spotifyUrl: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
  },
  hype: {
    id: "2xLMifQCjDGFmkHkpNLD9h",
    name: "SICKO MODE",
    artist: "Travis Scott",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:2xLMifQCjDGFmkHkpNLD9h",
    spotifyUrl: "https://open.spotify.com/track/2xLMifQCjDGFmkHkpNLD9h",
  },
  focused: {
    id: "7qiZfU4dY1lWllzX7mPBI3",
    name: "Shape of You",
    artist: "Ed Sheeran",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:7qiZfU4dY1lWllzX7mPBI3",
    spotifyUrl: "https://open.spotify.com/track/7qiZfU4dY1lWllzX7mPBI3",
  },
  romantic: {
    id: "4iJyoBOLtHqaGxP12qzhQI",
    name: "Perfect",
    artist: "Ed Sheeran",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:4iJyoBOLtHqaGxP12qzhQI",
    spotifyUrl: "https://open.spotify.com/track/4iJyoBOLtHqaGxP12qzhQI",
  },
  nostalgic: {
    id: "3AJwUDP919kvQ9QcozQPxg",
    name: "Yellow",
    artist: "Coldplay",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:3AJwUDP919kvQ9QcozQPxg",
    spotifyUrl: "https://open.spotify.com/track/3AJwUDP919kvQ9QcozQPxg",
  },
  angry: {
    id: "1fLlRApgzxWweF1JTf8yM5",
    name: "Numb",
    artist: "Linkin Park",
    albumImage: "",
    previewUrl: "",
    uri: "spotify:track:1fLlRApgzxWweF1JTf8yM5",
    spotifyUrl: "https://open.spotify.com/track/1fLlRApgzxWweF1JTf8yM5",
  },
};

const curatedSongsByMood = {
  happy: [
    "Happy - Pharrell Williams",
    "Uptown Funk - Bruno Mars",
    "Can't Stop the Feeling - Justin Timberlake",
    "Good Time - Owl City",
    "Best Day of My Life - American Authors",
    "Shut Up and Dance - Walk The Moon",
    "Sugar - Maroon 5",
    "On Top of the World - Imagine Dragons",
    "Walking on Sunshine - Katrina & The Waves",
    "I Gotta Feeling - Black Eyed Peas",
    "Dynamite - BTS",
    "Senorita - Shawn Mendes",
    "Levitating - Dua Lipa",
    "Peaches - Justin Bieber",
    "Love Nwantiti - CKay",
    "Kala Chashma - Badshah",
    "Gallan Goodiyan - DIl Dhadakne Do",
    "Bom Diggy Diggy - Zack Knight",
    "Ilahi - Arijit Singh",
    "Kar Gayi Chull - Badshah",
  ],
  chill: [
    "Sunset Lover - Petit Biscuit",
    "Location - Khalid",
    "Pink + White - Frank Ocean",
    "Electric Feel - MGMT",
    "Feels Like Summer - Childish Gambino",
    "Yellow - Coldplay",
    "Coffee - beabadoobee",
    "Let Me Down Slowly - Alec Benjamin",
    "Golden Hour - JVKE",
    "Ocean Eyes - Billie Eilish",
    "Kho Gaye Hum Kahan - Jasleen Royal",
    "Kasoor - Prateek Kuhad",
    "Alag Aasmaan - Anuv Jain",
    "Cold Mess - Prateek Kuhad",
    "Iktara - Amit Trivedi",
    "Tum Se Hi - Mohit Chauhan",
    "Raatan Lambiyan - Jubin Nautiyal",
    "Hawayein - Arijit Singh",
    "Dil Mere - The Local Train",
    "Shaam - Amit Trivedi",
  ],
  sad: [
    "Someone Like You - Adele",
    "Let Her Go - Passenger",
    "Fix You - Coldplay",
    "All I Want - Kodaline",
    "Happier - Olivia Rodrigo",
    "Drivers License - Olivia Rodrigo",
    "Stay With Me - Sam Smith",
    "When I Was Your Man - Bruno Mars",
    "Jealous - Labrinth",
    "Another Love - Tom Odell",
    "Channa Mereya - Arijit Singh",
    "Agar Tum Saath Ho - Alka Yagnik",
    "Tadap Tadap - KK",
    "Phir Le Aaya Dil - Arijit Singh",
    "Tujhe Bhula Diya - Mohit Chauhan",
    "Kabira - Arijit Singh",
    "Tune Jo Na Kaha - Mohit Chauhan",
    "Kal Ho Naa Ho - Sonu Nigam",
    "Hasi - Ami Mishra",
    "Bhula Dena - Mustafa Zahid",
  ],
  hype: [
    "SICKO MODE - Travis Scott",
    "POWER - Kanye West",
    "Turn Down for What - DJ Snake",
    "Titanium - David Guetta",
    "Animals - Martin Garrix",
    "Levels - Avicii",
    "Don't Let Me Down - Chainsmokers",
    "Bangarang - Skrillex",
    "Lose Yourself - Eminem",
    "Stronger - Kanye West",
    "Apna Time Aayega - Ranveer Singh",
    "Malhari - Vishal Dadlani",
    "Zinda - Siddharth Mahadevan",
    "Kar Har Maidan Fateh - Sukhwinder Singh",
    "Sultan - Sukhwinder Singh",
    "Sher Aaya Sher - DIVINE",
    "Kala Chashma - Amar Arshi",
    "Bom Diggy Diggy - Zack Knight",
    "DJ Waley Babu - Badshah",
    "High Rated Gabru - Guru Randhawa",
  ],
  focused: [
    "Experience - Ludovico Einaudi",
    "Time - Hans Zimmer",
    "River Flows in You - Yiruma",
    "Cornfield Chase - Hans Zimmer",
    "Nuvole Bianche - Ludovico Einaudi",
    "Arrival of the Birds - The Cinematic Orchestra",
    "Weightless - Marconi Union",
    "Gymnopedie No 1 - Erik Satie",
    "Clair de Lune - Debussy",
    "Interstellar Theme - Hans Zimmer",
    "Raabta Instrumental - Pritam",
    "Tum Hi Ho Instrumental - Mithoon",
    "Inception Time - Hans Zimmer",
    "Study Beats Lofi - Lofi Girl",
    "Deep Focus Playlist - Spotify",
    "Peaceful Piano - Spotify",
    "Ambient Study Music - Chillhop",
    "Coding Mode Music - Lofi Fruits",
    "Comptine d un autre ete - Yann Tiersen",
    "Kiss the Rain - Yiruma",
  ],
  romantic: [
    "Perfect - Ed Sheeran",
    "All of Me - John Legend",
    "A Thousand Years - Christina Perri",
    "Can t Help Falling in Love - Elvis Presley",
    "Love Me Like You Do - Ellie Goulding",
    "Until I Found You - Stephen Sanchez",
    "Adore You - Harry Styles",
    "Die For You - The Weeknd",
    "Lover - Taylor Swift",
    "At My Worst - Pink Sweat$",
    "Kesariya - Arijit Singh",
    "Raataan Lambiyan - Jubin Nautiyal",
    "Tum Hi Ho - Arijit Singh",
    "Ranjha - Jasleen Royal",
    "Agar Tum Saath Ho - Alka Yagnik",
    "Perfect - Rahul Vaidya",
    "Apna Bana Le - Arijit Singh",
    "Shayad - Arijit Singh",
    "Heeriye - Jasleen Royal",
    "Pehla Nasha - Udit Narayan",
  ],
  nostalgic: [
    "Yellow - Coldplay",
    "Viva La Vida - Coldplay",
    "Wonderwall - Oasis",
    "Hey Jude - The Beatles",
    "Bohemian Rhapsody - Queen",
    "Smells Like Teen Spirit - Nirvana",
    "Fix You - Coldplay",
    "Chasing Cars - Snow Patrol",
    "Hotel California - Eagles",
    "Take On Me - a-ha",
    "Kun Faya Kun - A R Rahman",
    "Kal Ho Naa Ho - Sonu Nigam",
    "Give Me Some Sunshine - Suraj Jagan",
    "Aashayein - KK",
    "Yun Hi Chala Chal - Udit Narayan",
    "Kahin To Hogi Woh - Rashid Ali",
    "Tera Hone Laga Hoon - Atif Aslam",
    "Pehli Nazar Mein - Atif Aslam",
    "Aaj Kal Zindagi - Shankar Mahadevan",
    "Dil Chahta Hai - Shankar Mahadevan",
  ],
  angry: [
    "Numb - Linkin Park",
    "In the End - Linkin Park",
    "Given Up - Linkin Park",
    "Killing In The Name - Rage Against The Machine",
    "Duality - Slipknot",
    "Chop Suey - System Of A Down",
    "Bodies - Drowning Pool",
    "Indestructible - Disturbed",
    "Break Stuff - Limp Bizkit",
    "My Songs Know What You Did In The Dark - Fall Out Boy",
    "Sadda Haq - Mohit Chauhan",
    "Bhaag Milkha Bhaag - Arif Lohar",
    "Sultan - Sukhwinder Singh",
    "Zinda - Siddharth Mahadevan",
    "Kar Har Maidan Fateh - Sukhwinder Singh",
    "Apna Time Aayega - Ranveer Singh",
    "Brothers Anthem - Vishal Dadlani",
    "Aarambh Hai Prachand - Piyush Mishra",
    "Ziddi Dil - Vishal Dadlani",
    "Jee Karda - Divya Kumar",
  ],
};

const MOOD_SIGNAL_TERMS = {
  happy: ["happy", "upbeat", "feel good", "party", "dance", "sunny", "joy"],
  chill: ["chill", "lofi", "calm", "ambient", "night", "soft", "relax"],
  sad: ["sad", "acoustic", "melancholy", "heart", "rain", "slow", "piano"],
  hype: ["hype", "edm", "club", "bass", "trap", "festival", "energy"],
  focused: ["focus", "study", "instrumental", "minimal", "work", "concentration", "jazz"],
  study: ["focus", "study", "instrumental", "minimal", "work", "concentration", "jazz"],
  romantic: ["love", "romantic", "date", "heart", "valentine", "duet", "soft"],
  nostalgic: ["throwback", "classic", "retro", "old", "memories", "vintage", "90s"],
  angry: ["angry", "rage", "intense", "metal", "hard", "aggressive", "loud"],
};

const moodAliasMap = {
  study: "focused",
  focus: "focused",
  calm: "chill",
  relaxed: "chill",
  love: "romantic",
  romance: "romantic",
  throwback: "nostalgic",
  retro: "nostalgic",
  rage: "angry",
  mad: "angry",
};

const hostDeviceSchema = z.object({
  deviceId: z.string().min(5),
});

const playSchema = z.object({
  trackId: z.string().optional(),
  deviceId: z.string().min(5).optional(),
});

const volumeSchema = z.object({
  volume: z.number().min(0).max(100),
});

const voteSchema = z.object({
  trackId: z.string().min(1),
  vote: z.enum(["dope", "drop"]),
});

const queueSearchSchema = z.object({
  query: z.string().min(2).max(120),
});

const queueLinkSchema = z.object({
  spotifyUrl: z.string().min(8).max(400),
});

const queueAddSchema = z.object({
  strategy: z.enum(["mood", "auto"]).optional(),
  count: z.number().int().min(1).max(10).optional(),
  languagePlan: z.enum(["default", "tri-language"]).optional(),
  instant: z.boolean().optional(),
});

const multilingualSongLibrary = {
  english: [
    "Blinding Lights - The Weeknd",
    "Levitating - Dua Lipa",
    "As It Was - Harry Styles",
    "Flowers - Miley Cyrus",
    "Someone You Loved - Lewis Capaldi",
    "Believer - Imagine Dragons",
    "Heat Waves - Glass Animals",
    "Good 4 U - Olivia Rodrigo",
    "Unholy - Sam Smith",
    "A Sky Full of Stars - Coldplay",
    "Stitches - Shawn Mendes",
    "Photograph - Ed Sheeran",
    "Shivers - Ed Sheeran",
    "Die With A Smile - Lady Gaga",
    "Watermelon Sugar - Harry Styles",
    "Demons - Imagine Dragons",
    "Bad Guy - Billie Eilish",
    "Happier Than Ever - Billie Eilish",
    "Numb - Linkin Park",
    "Counting Stars - OneRepublic",
    "Cheap Thrills - Sia",
    "Stay - The Kid LAROI",
    "Perfect - Ed Sheeran",
    "Photograph - Ed Sheeran",
    "Yellow - Coldplay",
  ],
  hindi: [
    "Kesariya - Arijit Singh",
    "Apna Bana Le - Arijit Singh",
    "Ranjha - Jasleen Royal",
    "Heeriye - Jasleen Royal",
    "Shayad - Arijit Singh",
    "Agar Tum Saath Ho - Alka Yagnik",
    "Tum Hi Ho - Arijit Singh",
    "Raataan Lambiyan - Jubin Nautiyal",
    "Kaise Hua - Vishal Mishra",
    "Kabira - Arijit Singh",
    "Ilahi - Arijit Singh",
    "Channa Mereya - Arijit Singh",
    "Kal Ho Naa Ho - Sonu Nigam",
    "Tera Ban Jaunga - Akhil Sachdeva",
    "Khairiyat - Arijit Singh",
    "Tujhe Kitna Chahne Lage - Arijit Singh",
    "Hamari Adhuri Kahani - Arijit Singh",
    "Kaun Tujhe - Palak Muchhal",
    "Zara Sa - KK",
    "Hawayein - Arijit Singh",
    "Muskurane - Arijit Singh",
    "Phir Le Aaya Dil - Arijit Singh",
    "Raatan Lambiyan - Jubin Nautiyal",
    "Tum Se Hi - Mohit Chauhan",
    "Baarishein - Anuv Jain",
  ],
  kannada: [
    "Belageddu - Kirik Party",
    "Kagadada Doniyalli - Kirik Party",
    "Bombe Helutaite - Raajakumara",
    "Anisuthide Yaako Indu - Mungaru Male",
    "Ninnindale - Milana",
    "Neene Modalu Neene Kone - Kiss",
    "Karabuu - Pogaru",
    "Marali Manasaagide - Gentleman",
    "Ninagagi - Ninagagi",
    "Yare Yare - Arjun Janya",
    "Paravashanadenu - Paramathma",
    "Jotheyali - Geetha",
    "Male Ninthu Hoda Mele - Milana",
    "Aane Maadi Heluteeni - Guru Shishyaru",
    "Dwapara - Krishnam Pranaya Sakhi",
    "Geleya Geleya - Chakravyuha",
    "Naa Naguva Modalene - Vishnu Priya",
    "Ello Maleyaagideyalla - Manasaare",
    "Minchagi Neenu Baralu - Gaalipata",
    "Mungaru Maleye - Mungaru Male",
    "Yenammi Yenammi - Ayogya",
    "Naguva Nayana - Pallavi Anu Pallavi",
    "Arare Avala Naguva - Mugulu Nage",
    "Dheera Dheera - KGF",
    "Salaam Rocky Bhai - KGF",
  ],
};

const moodLanguageSongLibrary = {
  happy: {
    english: [
      "Happy - Pharrell Williams",
      "Uptown Funk - Mark Ronson",
      "Cant Stop The Feeling - Justin Timberlake",
      "I Gotta Feeling - Black Eyed Peas",
      "Dynamite - BTS",
      "Levitating - Dua Lipa",
      "Shake It Off - Taylor Swift",
      "On Top Of The World - Imagine Dragons",
    ],
    hindi: [
      "Badtameez Dil - Pritam",
      "Gallan Goodiyan - Farhan Akhtar",
      "Kar Gayi Chull - Badshah",
      "Kala Chashma - Amar Arshi",
      "Jhoome Jo Pathaan - Arijit Singh",
      "What Jhumka - Arijit Singh",
      "Ilahi - Arijit Singh",
      "Ude Dil Befikre - Benny Dayal",
    ],
    kannada: [
      "Belageddu - Vijay Prakash",
      "Yenammi Yenammi - Vijay Prakash",
      "Karabuu - Chandan Shetty",
      "Arare Avala Naguva - Sonu Nigam",
      "Paravashanadenu - Sonu Nigam",
      "Marali Manasaagide - Sanjith Hegde",
      "Naa Naguva Modalene - Sonu Nigam",
      "Geleya Geleya - Sonu Nigam",
    ],
  },
  chill: {
    english: [
      "Sunset Lover - Petit Biscuit",
      "Yellow - Coldplay",
      "Ocean Eyes - Billie Eilish",
      "Location - Khalid",
      "Coffee - beabadoobee",
      "The Night We Met - Lord Huron",
      "Slow Dancing In The Dark - Joji",
      "Lovely - Billie Eilish",
    ],
    hindi: [
      "Kho Gaye Hum Kahan - Jasleen Royal",
      "Kasoor - Prateek Kuhad",
      "Baarishein - Anuv Jain",
      "Alag Aasmaan - Anuv Jain",
      "Hawayein - Arijit Singh",
      "Raataan Lambiyan - Jubin Nautiyal",
      "Tum Se Hi - Mohit Chauhan",
      "Iktara - Kavita Seth",
    ],
    kannada: [
      "Bombe Helutaite - Sonu Nigam",
      "Anisuthide Yaako Indu - Sonu Nigam",
      "Male Ninthu Hoda Mele - Sonu Nigam",
      "Jotheyali - S P Balasubrahmanyam",
      "Mungaru Maleye - Sonu Nigam",
      "Ninagagi - Hariharan",
      "Ninnindale - Sonu Nigam",
      "Ello Maleyagideyalla - Sonu Nigam",
    ],
  },
  sad: {
    english: [
      "Someone Like You - Adele",
      "Let Her Go - Passenger",
      "Fix You - Coldplay",
      "Another Love - Tom Odell",
      "Drivers License - Olivia Rodrigo",
      "All I Want - Kodaline",
      "Arcade - Duncan Laurence",
      "Happier - Olivia Rodrigo",
    ],
    hindi: [
      "Channa Mereya - Arijit Singh",
      "Agar Tum Saath Ho - Alka Yagnik",
      "Phir Le Aaya Dil - Arijit Singh",
      "Tujhe Bhula Diya - Mohit Chauhan",
      "Kabira - Arijit Singh",
      "Hamari Adhuri Kahani - Arijit Singh",
      "Muskurane - Arijit Singh",
      "Kaun Tujhe - Palak Muchhal",
    ],
    kannada: [
      "Ninagagi - Hariharan",
      "Naguva Nayana - S Janaki",
      "Mungaru Maleye - Sonu Nigam",
      "Anisuthide Yaako Indu - Sonu Nigam",
      "Ello Maleyagideyalla - Sonu Nigam",
      "Ninnindale - Sonu Nigam",
      "Bombe Helutaite - Sonu Nigam",
      "Male Ninthu Hoda Mele - Sonu Nigam",
    ],
  },
  hype: {
    english: [
      "SICKO MODE - Travis Scott",
      "POWER - Kanye West",
      "Turn Down For What - DJ Snake",
      "Animals - Martin Garrix",
      "Titanium - David Guetta",
      "Believer - Imagine Dragons",
      "Stronger - Kanye West",
      "Numb Encore - Jay Z",
    ],
    hindi: [
      "Apna Time Aayega - Ranveer Singh",
      "Malhari - Vishal Dadlani",
      "Sher Aaya Sher - DIVINE",
      "Sultan - Sukhwinder Singh",
      "Kar Har Maidan Fateh - Sukhwinder Singh",
      "Bhaag Milkha Bhaag - Arif Lohar",
      "Zinda - Siddharth Mahadevan",
      "Brothers Anthem - Vishal Dadlani",
    ],
    kannada: [
      "Dheera Dheera - KGF",
      "Salaam Rocky Bhai - KGF",
      "Karabuu - Chandan Shetty",
      "Yenammi Yenammi - Vijay Prakash",
      "Tagaru Banthu Tagaru - Anthony Daasan",
      "Kuladalli Keelyavudo - Doddmane Hudga",
      "Basanni - Yajamana",
      "Namma Kaayo Devane - KGF",
    ],
  },
  focused: {
    english: [
      "Experience - Ludovico Einaudi",
      "Time - Hans Zimmer",
      "Cornfield Chase - Hans Zimmer",
      "River Flows In You - Yiruma",
      "Clair De Lune - Debussy",
      "Gymnopedie No 1 - Erik Satie",
      "Weightless - Marconi Union",
      "Arrival Of The Birds - The Cinematic Orchestra",
    ],
    hindi: [
      "Raabta Instrumental - Pritam",
      "Tum Hi Ho Instrumental - Mithoon",
      "Kesariya Instrumental - Pritam",
      "Kal Ho Naa Ho Instrumental - Shankar Ehsaan Loy",
      "Iktara Instrumental - Amit Trivedi",
      "Kabira Instrumental - Pritam",
      "Ranjha Instrumental - Jasleen Royal",
      "Agar Tum Saath Ho Instrumental - A R Rahman",
    ],
    kannada: [
      "Bombe Helutaite Instrumental - V Harikrishna",
      "Anisuthide Instrumental - Mano Murthy",
      "Mungaru Maleye Instrumental - Mano Murthy",
      "Jotheyali Instrumental - Rajan Nagendra",
      "Ninnindale Instrumental - Mano Murthy",
      "Naguva Nayana Instrumental - Ilaiyaraaja",
      "Belageddu Instrumental - B Ajaneesh Loknath",
      "Paravashanadenu Instrumental - V Harikrishna",
    ],
  },
  romantic: {
    english: [
      "Perfect - Ed Sheeran",
      "All Of Me - John Legend",
      "Until I Found You - Stephen Sanchez",
      "A Thousand Years - Christina Perri",
      "Can I Be Him - James Arthur",
      "Love Me Like You Do - Ellie Goulding",
      "Lover - Taylor Swift",
      "Adore You - Harry Styles",
    ],
    hindi: [
      "Kesariya - Arijit Singh",
      "Ranjha - Jasleen Royal",
      "Tum Hi Ho - Arijit Singh",
      "Raataan Lambiyan - Jubin Nautiyal",
      "Apna Bana Le - Arijit Singh",
      "Shayad - Arijit Singh",
      "Tera Ban Jaunga - Akhil Sachdeva",
      "Heeriye - Jasleen Royal",
    ],
    kannada: [
      "Ninnindale - Sonu Nigam",
      "Anisuthide Yaako Indu - Sonu Nigam",
      "Bombe Helutaite - Sonu Nigam",
      "Ninagagi - Hariharan",
      "Male Ninthu Hoda Mele - Sonu Nigam",
      "Jotheyali - S P Balasubrahmanyam",
      "Arare Avala Naguva - Sonu Nigam",
      "Ello Maleyagideyalla - Sonu Nigam",
    ],
  },
  nostalgic: {
    english: [
      "Yellow - Coldplay",
      "Viva La Vida - Coldplay",
      "Wonderwall - Oasis",
      "Hey Jude - The Beatles",
      "Hotel California - Eagles",
      "Take On Me - a-ha",
      "Chasing Cars - Snow Patrol",
      "Smells Like Teen Spirit - Nirvana",
    ],
    hindi: [
      "Kal Ho Naa Ho - Sonu Nigam",
      "Kun Faya Kun - A R Rahman",
      "Aaj Kal Zindagi - Shankar Mahadevan",
      "Dil Chahta Hai - Shankar Mahadevan",
      "Give Me Some Sunshine - Suraj Jagan",
      "Pehli Nazar Mein - Atif Aslam",
      "Tera Hone Laga Hoon - Atif Aslam",
      "Kahin To Hogi Woh - Rashid Ali",
    ],
    kannada: [
      "Jotheyali - S P Balasubrahmanyam",
      "Naguva Nayana - S Janaki",
      "Anisuthide Yaako Indu - Sonu Nigam",
      "Bombe Helutaite - Sonu Nigam",
      "Mungaru Maleye - Sonu Nigam",
      "Ninagagi - Hariharan",
      "Male Ninthu Hoda Mele - Sonu Nigam",
      "Yare Yare - Arjun Janya",
    ],
  },
  angry: {
    english: [
      "Numb - Linkin Park",
      "In The End - Linkin Park",
      "Duality - Slipknot",
      "Chop Suey - System Of A Down",
      "Killing In The Name - Rage Against The Machine",
      "Break Stuff - Limp Bizkit",
      "Indestructible - Disturbed",
      "Bodies - Drowning Pool",
    ],
    hindi: [
      "Sadda Haq - Mohit Chauhan",
      "Zinda - Siddharth Mahadevan",
      "Brothers Anthem - Vishal Dadlani",
      "Aarambh Hai Prachand - Piyush Mishra",
      "Apna Time Aayega - Ranveer Singh",
      "Sultan - Sukhwinder Singh",
      "Kar Har Maidan Fateh - Sukhwinder Singh",
      "Bhaag Milkha Bhaag - Arif Lohar",
    ],
    kannada: [
      "Dheera Dheera - KGF",
      "Salaam Rocky Bhai - KGF",
      "Namma Kaayo Devane - KGF",
      "Tagaru Banthu Tagaru - Anthony Daasan",
      "Basanni - Yajamana",
      "Karabuu - Chandan Shetty",
      "Kuladalli Keelyavudo - Doddmane Hudga",
      "Yenammi Yenammi - Vijay Prakash",
    ],
  },
};

const QUEUE_RECENT_WINDOW_DEPTH = 420;

function buildSafeSpotifyDebug({ route, stage, reason, status, source, tracker } = {}) {
  const debug = {
    route: String(route || "").trim(),
    stage: String(stage || "").trim(),
    reason: String(reason || "unknown").trim(),
    status: Number(status) || 0,
  };

  const normalizedSource = String(source || "").trim();
  if (normalizedSource) {
    debug.source = normalizedSource;
  }

  if (tracker?.failureCount) {
    debug.spotifyFailures = {
      count: tracker.failureCount,
      statuses: tracker.statuses,
      reasons: tracker.reasons,
    };
  }

  return debug;
}

function logSpotifyRouteWarning({
  route,
  roomId,
  actorUserId,
  stage,
  reason,
  status,
  source,
  tracker,
} = {}) {
  console.warn("[spotify-route-warning]", {
    route: String(route || "").trim(),
    roomId: String(roomId || "").trim(),
    hasActorUserId: Boolean(actorUserId),
    stage: String(stage || "").trim(),
    reason: String(reason || "unknown").trim(),
    status: Number(status) || 0,
    source: String(source || "").trim(),
    spotifyFailures: tracker?.failureCount ? tracker : undefined,
  });
}

function createSpotifyFailureTracker() {
  return {
    failureCount: 0,
    statuses: {},
    reasons: [],
  };
}

function trackSpotifyFailure(tracker, { status, reason } = {}) {
  if (!tracker) {
    return;
  }

  tracker.failureCount += 1;
  const key = String(Number(status) || 0);
  tracker.statuses[key] = (tracker.statuses[key] || 0) + 1;

  const normalizedReason = String(reason || "").trim();
  if (
    normalizedReason
    && !tracker.reasons.includes(normalizedReason)
    && tracker.reasons.length < 5
  ) {
    tracker.reasons.push(normalizedReason);
  }
}

function isSpotifyRateLimited(tracker) {
  return Number(tracker?.statuses?.["429"] || 0) > 0;
}

function pickGenres(room) {
  const mood = room?.vibe?.dominantMood || room?.theme || "chill";
  return moodToGenres[mood] || moodToGenres.chill;
}

function normalizeLanguageBucket(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) {
    return "global";
  }

  if (CORE_LANGUAGE_BUCKETS.includes(raw)) {
    return raw;
  }

  if (["hi", "hindi", "bollywood"].includes(raw)) {
    return "hindi";
  }

  if (["kn", "kannada", "sandalwood"].includes(raw)) {
    return "kannada";
  }

  if (["en", "english", "global"].includes(raw)) {
    return raw === "en" ? "english" : raw;
  }

  return "global";
}

function detectLanguageHintFromQuery(value) {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) {
    return "global";
  }

  if (/\b(kannada|sandalwood|kn)\b/.test(normalized)) {
    return "kannada";
  }

  if (/\b(hindi|bollywood|desi|hindustani|hi)\b/.test(normalized)) {
    return "hindi";
  }

  if (/\b(english|global|international|en)\b/.test(normalized)) {
    return "english";
  }

  return "global";
}

function normalizeQueryRow(value) {
  if (typeof value === "string") {
    const query = String(value || "").trim();
    if (!query) {
      return null;
    }

    return {
      query,
      languageBucket: detectLanguageHintFromQuery(query),
    };
  }

  if (!value || typeof value !== "object") {
    return null;
  }

  const query = String(value.query || "").trim();
  if (!query) {
    return null;
  }

  return {
    query,
    languageBucket: normalizeLanguageBucket(value.languageBucket || detectLanguageHintFromQuery(query)),
  };
}

function dedupeQueryRows(rows = []) {
  const list = Array.isArray(rows) ? rows : [];
  const seen = new Set();
  const normalized = [];

  for (const row of list) {
    const safe = normalizeQueryRow(row);
    if (!safe) {
      continue;
    }

    const key = `${safe.query.toLowerCase()}|${safe.languageBucket}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    normalized.push(safe);
  }

  return normalized;
}

function getLanguageBalancedQueryRows(room) {
  const mood = room?.vibe?.dominantMood || room?.theme || "chill";

  return dedupeQueryRows([
    { query: `${mood} english songs`, languageBucket: "english" },
    { query: `${mood} english hits`, languageBucket: "english" },
    { query: `${mood} hindi songs`, languageBucket: "hindi" },
    { query: `${mood} bollywood playlist`, languageBucket: "hindi" },
    { query: `${mood} kannada songs`, languageBucket: "kannada" },
    { query: `${mood} sandalwood hits`, languageBucket: "kannada" },
  ]);
}

function getBaseMoodQueries(room) {
  const mood = room?.vibe?.dominantMood || room?.theme || "chill";
  const genres = pickGenres(room);
  return [
    [mood, ...genres, "songs"].join(" "),
    `${mood} ${genres[0] || "playlist"} multilingual`,
    `${mood} hindi songs`,
    `${mood} kannada songs`,
    `${mood} kpop latin arabic songs`,
    `${mood} global playlist`,
  ];
}

function getEmergencyQueries(room) {
  const mood = room?.vibe?.dominantMood || room?.theme || "chill";
  return [
    `${mood} hits`,
    `${mood} top english hits`,
    `${mood} top hindi hits`,
    `${mood} top kannada hits`,
    "top global songs any language",
    "viral songs multilingual",
    "best songs 2026 hindi english kannada",
    "kpop latin arabic hits",
  ];
}

function getMoodKey(room) {
  const raw = String(room?.vibe?.dominantMood || room?.theme || "chill").trim().toLowerCase();
  const normalizedMood = moodAliasMap[raw] || raw;

  if (curatedSongsByMood[normalizedMood]) {
    return normalizedMood;
  }

  return "chill";
}

function getMoodLanguageSongPool(room, languageBucket) {
  const bucket = normalizeLanguageBucket(languageBucket);
  const moodKey = getMoodKey(room);
  const moodSpecificRows = moodLanguageSongLibrary?.[moodKey]?.[bucket] || [];
  const genericRows = multilingualSongLibrary?.[bucket] || [];
  return Array.from(new Set([...moodSpecificRows, ...genericRows]));
}

function rotateRows(rows, offset = 0) {
  const list = Array.isArray(rows) ? rows : [];
  if (!list.length) {
    return [];
  }

  const safeOffset = ((Number(offset) || 0) % list.length + list.length) % list.length;
  if (safeOffset === 0) {
    return list.slice();
  }

  return [...list.slice(safeOffset), ...list.slice(0, safeOffset)];
}

function inferLanguageBucketFromSongText(value) {
  const normalized = normalizeTrackText(value);
  if (!normalized) {
    return "global";
  }

  const hindiHints = [
    "arijit",
    "atif",
    "shreya",
    "jubin",
    "pritam",
    "bollywood",
    "sonu nigam",
    "kk",
    "jasleen",
  ];

  const kannadaHints = [
    "kannada",
    "sandalwood",
    "arjun janya",
    "vijay prakash",
    "mangli",
    "raghu dixit",
    "belageddu",
    "bombe helutaite",
    "anisuthide",
    "jotheyali",
  ];

  if (kannadaHints.some((hint) => normalized.includes(hint))) {
    return "kannada";
  }

  if (hindiHints.some((hint) => normalized.includes(hint))) {
    return "hindi";
  }

  if (/[\u0c80-\u0cff]/.test(String(value || ""))) {
    return "kannada";
  }

  if (/[\u0900-\u097f]/.test(String(value || ""))) {
    return "hindi";
  }

  return /[a-z]/i.test(String(value || "")) ? "english" : "global";
}

function normalizeSongSeedEntry(entry) {
  if (typeof entry === "string") {
    const query = String(entry || "").trim();
    if (!query) {
      return null;
    }

    return {
      query,
      languageBucket: inferLanguageBucketFromSongText(query),
    };
  }

  if (!entry || typeof entry !== "object") {
    return null;
  }

  const query = String(entry.query || entry.song || "").trim();
  if (!query) {
    return null;
  }

  return {
    query,
    languageBucket: normalizeLanguageBucket(entry.languageBucket || inferLanguageBucketFromSongText(query)),
  };
}

function dedupeSongSeedRows(rows = []) {
  const list = Array.isArray(rows) ? rows : [];
  const seen = new Set();
  const output = [];

  for (const row of list) {
    const safe = normalizeSongSeedEntry(row);
    if (!safe) {
      continue;
    }

    const key = `${safe.query.toLowerCase()}|${safe.languageBucket}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    output.push(safe);
  }

  return output;
}

function splitSongTrackAndArtist(songEntry) {
  const value = String(songEntry || "").trim();
  if (!value) {
    return { track: "", artist: "" };
  }

  const [track, ...artistParts] = value.split(" - ");
  return {
    track: String(track || "").trim(),
    artist: String(artistParts.join(" - ") || "").trim(),
  };
}

function buildSpotifyTrackArtistQuery(songEntry) {
  const { track, artist } = splitSongTrackAndArtist(songEntry);
  if (!track) {
    return "";
  }

  if (!artist) {
    return track;
  }

  return `track:${track} artist:${artist}`;
}

function parseJsonObjectFromText(value) {
  if (!value || typeof value !== "string") {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    const start = value.indexOf("{");
    const end = value.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(value.slice(start, end + 1));
      } catch {
        return null;
      }
    }

    return null;
  }
}

function buildVotePreferenceSummary(room) {
  const queue = Array.isArray(room?.queue) ? room.queue : [];
  const loved = queue
    .filter((track) => Number(track.voteScore) > 0)
    .sort((a, b) => Number(b.voteScore) - Number(a.voteScore))
    .slice(0, 4)
    .map((track) => `${track.name} - ${track.artist}`);
  const dropped = queue
    .filter((track) => Number(track.voteScore) < 0)
    .sort((a, b) => Number(a.voteScore) - Number(b.voteScore))
    .slice(0, 4)
    .map((track) => `${track.name} - ${track.artist}`);

  return {
    loved,
    dropped,
  };
}

async function buildGeminiQueueQueries(room) {
  const fallbackQueries = getBaseMoodQueries(room);
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return {
      queries: fallbackQueries,
      source: "fallback",
    };
  }

  try {
    const mood = room?.vibe?.dominantMood || room?.theme || "chill";
    const energy = Number(room?.vibe?.energy) || 50;
    const votePrefs = buildVotePreferenceSummary(room);
    const response = await fetch(
      `${GEMINI_API_BASE}/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: [
                    "Return JSON only.",
                    "Build Spotify search queries for queue recommendations.",
                    `Mood: ${mood}`,
                    `Energy: ${energy}`,
                    `Loved tracks: ${votePrefs.loved.join(" | ") || "none"}`,
                    `Dropped tracks: ${votePrefs.dropped.join(" | ") || "none"}`,
                    "Need multilingual songs and mixed language queries.",
                    "Output schema: {\"queries\": string[3..6]}",
                    "Do not include markdown fences.",
                  ].join("\n"),
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: "application/json",
          },
        }),
      },
    );

    if (!response.ok) {
      return {
        queries: fallbackQueries,
        source: "fallback",
      };
    }

    const payload = await response.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = parseJsonObjectFromText(text);
    const queries = Array.isArray(parsed?.queries)
      ? parsed.queries
          .map((value) => String(value || "").trim())
          .filter((value) => value.length >= 3)
          .slice(0, 6)
      : [];

    return {
      queries: queries.length ? Array.from(new Set([...queries, ...fallbackQueries])) : fallbackQueries,
      source: queries.length ? "gemini" : "fallback",
    };
  } catch {
    return {
      queries: fallbackQueries,
      source: "fallback",
    };
  }
}

function mapTrack(track) {
  const trackId = String(track?.id || "").trim();
  const uri = String(track?.uri || "").trim();
  const languageHint = normalizeLanguageBucket(track?.languageHint || "");
  return {
    id: trackId,
    name: String(track?.name || "").trim(),
    artist: track.artists?.map((artist) => artist.name).join(", ") || "Unknown",
    languageHint: languageHint === "global" ? "" : languageHint,
    durationMs: Number(track.duration_ms) || 0,
    albumImage: track.album?.images?.[0]?.url || "",
    uri,
    previewUrl: track.preview_url || "",
    spotifyUrl: track.external_urls?.spotify || "",
  };
}

function isPlayableTrack(track) {
  const id = String(track?.id || "").trim();
  const uri = String(track?.uri || "").trim();
  return Boolean(id && uri.startsWith("spotify:track:"));
}

function dedupeTracksById(rows = []) {
  const list = Array.isArray(rows) ? rows : [];
  const seen = new Set();
  return list.filter((track) => {
    const id = String(track?.id || "").trim();
    if (!id || seen.has(id)) {
      return false;
    }
    seen.add(id);
    return true;
  });
}

function buildQueueExclusionIds(
  room,
  {
    includeCurrentTrack = true,
    includeHistory = true,
    historyDepth = QUEUE_RECENT_WINDOW_DEPTH,
  } = {},
) {
  const currentTrackIds = includeCurrentTrack
    ? [
      room?.playback?.currentTrackId,
      room?.queue?.[0]?.id,
    ].filter(Boolean)
    : [];
  const queueIds = (room?.queue || []).map((track) => track?.id).filter(Boolean);
  const historyIds = includeHistory
    ? (room?.trackHistoryIds || []).filter(Boolean).slice(-historyDepth)
    : [];

  return new Set([...currentTrackIds, ...queueIds, ...historyIds]);
}

function extractSpotifyTrackId(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return "";
  }

  if (raw.startsWith("spotify:track:")) {
    return raw.split(":").pop() || "";
  }

  const directMatch = raw.match(/^[A-Za-z0-9]{22}$/);
  if (directMatch) {
    return directMatch[0];
  }

  try {
    const parsed = new URL(raw);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const trackIndex = segments.findIndex((segment) => segment === "track");
    if (trackIndex >= 0 && segments[trackIndex + 1]) {
      return segments[trackIndex + 1].split("?")[0];
    }
  } catch {
    return "";
  }

  return "";
}

function parseSpotifyRetryAfterMs(response, fallbackMs = 1200) {
  const rawHeader = String(response?.headers?.get?.("retry-after") || "").trim();
  const asSeconds = Number(rawHeader);
  if (Number.isFinite(asSeconds) && asSeconds > 0) {
    return Math.max(300, Math.min(5000, Math.round(asSeconds * 1000)));
  }

  return Math.max(300, Number(fallbackMs) || 1200);
}

function normalizeSpotifyMarketParam(market) {
  const raw = String(market || "").trim();
  if (!raw || raw.toLowerCase() === "from_token") {
    return "";
  }

  if (!/^[a-z]{2}$/i.test(raw)) {
    return "";
  }

  return raw.toUpperCase();
}

async function fetchSpotifyTrackById({
  accessToken,
  trackId,
  includeMeta = false,
  failureTracker = null,
  attempt = 0,
  maxRetries = 1,
}) {
  if (!trackId) {
    if (includeMeta) {
      return {
        track: null,
        status: 0,
        reason: "track-id-missing",
      };
    }
    return null;
  }

  try {
    const response = await fetch(`https://api.spotify.com/v1/tracks/${encodeURIComponent(trackId)}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      if (response.status === 429 && attempt < maxRetries) {
        await waitMs(parseSpotifyRetryAfterMs(response, 1200));
        return fetchSpotifyTrackById({
          accessToken,
          trackId,
          includeMeta,
          failureTracker,
          attempt: attempt + 1,
          maxRetries,
        });
      }

      const reason = response.status === 401
        ? "spotify-auth-expired"
        : "spotify-track-fetch-failed";
      trackSpotifyFailure(failureTracker, {
        status: response.status,
        reason,
      });

      if (includeMeta) {
        return {
          track: null,
          status: response.status,
          reason,
        };
      }

      return null;
    }

    const payload = await response.json();
    const mappedTrack = payload?.id ? mapTrack(payload) : null;
    if (includeMeta) {
      return {
        track: mappedTrack,
        status: mappedTrack ? 200 : 404,
        reason: mappedTrack ? "ok" : "spotify-track-missing",
      };
    }

    return mappedTrack;
  } catch {
    trackSpotifyFailure(failureTracker, {
      status: 0,
      reason: "spotify-track-fetch-network-failed",
    });

    if (includeMeta) {
      return {
        track: null,
        status: 0,
        reason: "spotify-track-fetch-network-failed",
      };
    }

    return null;
  }
}

async function searchFirstSpotifyTrack({
  accessToken,
  query,
  excludeIds = new Set(),
  includeMeta = false,
  failureTracker = null,
  market = "from_token",
  attempt = 0,
  maxRetries = 1,
}) {
  const params = new URLSearchParams({
    q: String(query || "").trim(),
    type: "track",
    limit: "10",
  });

  const marketCode = normalizeSpotifyMarketParam(market);
  if (marketCode) {
    params.set("market", marketCode);
  }

  try {
    const response = await fetch(`https://api.spotify.com/v1/search?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      if (response.status === 429 && attempt < maxRetries) {
        await waitMs(parseSpotifyRetryAfterMs(response, 1000));
        return searchFirstSpotifyTrack({
          accessToken,
          query,
          excludeIds,
          includeMeta,
          failureTracker,
          market,
          attempt: attempt + 1,
          maxRetries,
        });
      }

      const reason = response.status === 401
        ? "spotify-auth-expired"
        : "spotify-search-failed";
      trackSpotifyFailure(failureTracker, {
        status: response.status,
        reason,
      });

      if (includeMeta) {
        return {
          track: null,
          status: response.status,
          reason,
        };
      }

      return null;
    }

    const payload = await response.json();
    const items = payload?.tracks?.items || [];
    const firstAvailable = items
      .map(mapTrack)
      .find((track) => track?.id && !excludeIds.has(track.id));

    if (includeMeta) {
      return {
        track: firstAvailable || null,
        status: firstAvailable ? 200 : 404,
        reason: firstAvailable ? "ok" : "spotify-search-empty",
      };
    }

    return firstAvailable || null;
  } catch {
    trackSpotifyFailure(failureTracker, {
      status: 0,
      reason: "spotify-search-network-failed",
    });

    if (includeMeta) {
      return {
        track: null,
        status: 0,
        reason: "spotify-search-network-failed",
      };
    }

    return null;
  }
}

async function fetchCuratedMoodTracks({
  accessToken,
  room,
  excludeIds = new Set(),
  desiredCount = 16,
  failureTracker = null,
  market = "from_token",
}) {
  const moodKey = getMoodKey(room);
  const curatedSongs = curatedSongsByMood[moodKey] || curatedSongsByMood.chill;
  const historyOffset = Array.isArray(room?.trackHistoryIds) ? room.trackHistoryIds.length : 0;
  const rotatedMoodSeeds = rotateRows(curatedSongs, historyOffset);
  const languageSeedRows = CORE_LANGUAGE_BUCKETS.flatMap((bucket) => (
    rotateRows(getMoodLanguageSongPool(room, bucket), historyOffset)
      .slice(0, Math.max(6, Number(desiredCount)))
      .map((query) => ({ query, languageBucket: bucket }))
  ));

  const combinedSeeds = dedupeSongSeedRows([
    ...rotatedMoodSeeds,
    ...languageSeedRows,
  ]);

  const maxAttempts = Math.min(combinedSeeds.length, Math.max(Number(desiredCount) * 3, 12));

  const discovered = [];
  const localExcludeIds = new Set(excludeIds);

  for (const songEntry of combinedSeeds.slice(0, maxAttempts)) {
    const query = buildSpotifyTrackArtistQuery(songEntry.query) || String(songEntry.query || "").trim();
    if (!query) {
      continue;
    }

    const result = await searchFirstSpotifyTrack({
      accessToken,
      query,
      excludeIds: localExcludeIds,
      includeMeta: true,
      failureTracker,
      market,
    });

    const rawTrack = result?.track || null;
    const track = rawTrack
      ? {
        ...rawTrack,
        languageHint: rawTrack.languageHint || songEntry.languageBucket || "",
      }
      : null;

    if (!track?.id || !isPlayableTrack(track) || localExcludeIds.has(track.id)) {
      continue;
    }

    localExcludeIds.add(track.id);
    discovered.push(track);

    if (discovered.length >= desiredCount) {
      break;
    }
  }

  return discovered;
}

async function searchMoodTracks({
  accessToken,
  queries,
  excludeIds = new Set(),
  failureTracker = null,
  market = "from_token",
}) {
  const discovered = [];
  const seen = new Set();
  const normalizedQueries = Array.isArray(queries) && queries.length
    ? dedupeQueryRows(queries)
    : [{ query: "chill playlist", languageBucket: "global" }];

  for (const queryRow of normalizedQueries.slice(0, 8)) {
    const query = String(queryRow?.query || "").trim();
    const languageBucket = normalizeLanguageBucket(queryRow?.languageBucket || "global");
    if (!query) {
      continue;
    }

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const offset = Math.floor(Math.random() * 900);
      const params = new URLSearchParams({
        q: query,
        type: "track",
        limit: "10",
        offset: String(offset),
      });

      const marketCode = normalizeSpotifyMarketParam(market);
      if (marketCode) {
        params.set("market", marketCode);
      }

      let items = [];
      try {
        const response = await fetch(`https://api.spotify.com/v1/search?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (!response.ok) {
          const reason = response.status === 401
            ? "spotify-auth-expired"
            : "spotify-search-failed";
          trackSpotifyFailure(failureTracker, {
            status: response.status,
            reason,
          });
          continue;
        }

        const payload = await response.json();
        items = payload?.tracks?.items || [];
      } catch {
        trackSpotifyFailure(failureTracker, {
          status: 0,
          reason: "spotify-search-network-failed",
        });
        continue;
      }

      for (const item of items) {
        const mapped = mapTrack(item);
        if (CORE_LANGUAGE_BUCKETS.includes(languageBucket) && !mapped.languageHint) {
          mapped.languageHint = languageBucket;
        }

        if (!mapped.id || excludeIds.has(mapped.id) || seen.has(mapped.id)) {
          continue;
        }

        seen.add(mapped.id);
        discovered.push(mapped);
      }

      if (discovered.length >= 120) {
        return discovered;
      }
    }
  }

  return discovered;
}

function waitMs(ms = 0) {
  const timeout = Math.max(0, Number(ms) || 0);
  return new Promise((resolve) => {
    setTimeout(resolve, timeout);
  });
}

async function fetchRecommendationTracks({
  accessToken,
  room,
  excludeIds = new Set(),
  failureTracker = null,
  market = "from_token",
}) {
  const genres = pickGenres(room).slice(0, 5);
  if (!genres.length) {
    return [];
  }

  const seedGroups = [
    genres.slice(0, 5),
    genres.slice(0, 3),
    [genres[0], "pop", "world-music"].filter(Boolean),
    [genres[0], "latin", "k-pop"].filter(Boolean),
  ];

  const collected = [];
  const attempted = new Set();

  for (const group of seedGroups) {
    const seedGenres = Array.from(new Set(group)).slice(0, 5).join(",");
    if (!seedGenres || attempted.has(seedGenres)) {
      continue;
    }
    attempted.add(seedGenres);

    const params = new URLSearchParams({
      seed_genres: seedGenres,
      limit: "40",
    });

    const marketCode = normalizeSpotifyMarketParam(market);
    if (marketCode) {
      params.set("market", marketCode);
    }

    let items = [];
    try {
      const response = await fetch(`https://api.spotify.com/v1/recommendations?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        const reason = response.status === 401
          ? "spotify-auth-expired"
          : "spotify-recommendations-failed";
        trackSpotifyFailure(failureTracker, {
          status: response.status,
          reason,
        });
        continue;
      }

      const payload = await response.json();
      items = payload?.tracks || [];
    } catch {
      trackSpotifyFailure(failureTracker, {
        status: 0,
        reason: "spotify-recommendations-network-failed",
      });
      continue;
    }

    collected.push(
      ...items
        .map(mapTrack)
        .filter((track) => track?.id && !excludeIds.has(track.id)),
    );

    if (collected.length >= 100) {
      break;
    }
  }

  return dedupeTracksById(collected);
}

function normalizeTrackText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s\-\u0600-\u06ff\u0900-\u097f\u0b80-\u0bff\u0c00-\u0c7f\uac00-\ud7af]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectTrackLanguageBucket(track) {
  const explicit = normalizeLanguageBucket(track?.languageHint || "");
  if (CORE_LANGUAGE_BUCKETS.includes(explicit)) {
    return explicit;
  }

  const text = `${String(track?.name || "")} ${String(track?.artist || "")}`;
  const normalized = normalizeTrackText(text);

  const kannadaHints = ["kannada", "sandalwood", "arjun janya", "belageddu", "bombe helutaite", "anisuthide", "jotheyali"];
  const hindiHints = ["hindi", "bollywood", "arijit", "jubin", "atif", "shreya", "pritam", "sonu nigam", "kk"];

  if (kannadaHints.some((hint) => normalized.includes(hint))) {
    return "kannada";
  }

  if (hindiHints.some((hint) => normalized.includes(hint))) {
    return "hindi";
  }

  if (/[\u0c80-\u0cff]/.test(text)) {
    return "kannada";
  }

  if (/[\u0b80-\u0bff]/.test(text)) {
    return "tamil";
  }
  if (/[\u0c00-\u0c7f]/.test(text)) {
    return "telugu";
  }
  if (/[\u0900-\u097f]/.test(text)) {
    return "hindi";
  }
  if (/[\uac00-\ud7af]/.test(text)) {
    return "korean";
  }
  if (/[\u0600-\u06ff]/.test(text)) {
    return "arabic";
  }
  if (/[a-z]/i.test(text)) {
    return "english";
  }

  return "global";
}

function buildQueueVoteAffinity(room) {
  const prefs = buildVotePreferenceSummary(room);
  const lovedArtists = new Set(
    prefs.loved
      .map((entry) => String(entry).split(" - ")[1] || "")
      .map((value) => normalizeTrackText(value))
      .filter(Boolean),
  );
  const droppedArtists = new Set(
    prefs.dropped
      .map((entry) => String(entry).split(" - ")[1] || "")
      .map((value) => normalizeTrackText(value))
      .filter(Boolean),
  );

  return {
    lovedArtists,
    droppedArtists,
  };
}

function scoreMoodFit(track, mood, genres = []) {
  const normalizedText = normalizeTrackText(`${track?.name || ""} ${track?.artist || ""}`);
  if (!normalizedText) {
    return 0;
  }

  const moodTerms = MOOD_SIGNAL_TERMS[mood] || MOOD_SIGNAL_TERMS.chill;
  const genreTerms = Array.isArray(genres) ? genres : [];
  const terms = Array.from(new Set([...moodTerms, ...genreTerms]))
    .map((value) => normalizeTrackText(value))
    .filter(Boolean);

  let score = 0;
  for (const term of terms) {
    if (normalizedText.includes(term)) {
      score += 1.1;
    }
  }

  return score;
}

function rankQueueCandidates(candidates, room, {
  strategy = "auto",
  selectedLanguageCounts = {},
  targetLanguageBucket = "global",
} = {}) {
  const rows = Array.isArray(candidates) ? candidates : [];
  if (!rows.length) {
    return [];
  }

  const mood = room?.vibe?.dominantMood || room?.theme || "chill";
  const genres = pickGenres(room);
  const voteAffinity = buildQueueVoteAffinity(room);

  return rows
    .map((track) => {
      const artistText = normalizeTrackText(track?.artist || "");
      const languageBucket = detectTrackLanguageBucket(track);
      const languageCount = Number(selectedLanguageCounts?.[languageBucket] || 0);
      const targetBucket = normalizeLanguageBucket(targetLanguageBucket);

      let score = 1;
      score += scoreMoodFit(track, mood, genres);

      if (track?.previewUrl) {
        score += 0.6;
      }

      if (strategy !== "mood") {
        if (voteAffinity.lovedArtists.size && voteAffinity.lovedArtists.has(artistText)) {
          score += 3;
        }

        if (voteAffinity.droppedArtists.size && voteAffinity.droppedArtists.has(artistText)) {
          score -= 2;
        }
      }

      if (languageCount === 0) {
        score += 0.9;
      } else {
        score -= languageCount * 1.25;
      }

      if (CORE_LANGUAGE_BUCKETS.includes(targetBucket)) {
        if (languageBucket === targetBucket) {
          score += 2.75;
        } else if (CORE_LANGUAGE_BUCKETS.includes(languageBucket)) {
          score -= 0.6;
        } else {
          score -= 1.2;
        }
      }

      // Small jitter avoids deterministic repetition when many tracks tie.
      score += Math.random() * 0.2;

      return {
        track,
        score,
        languageBucket,
      };
    })
    .sort((a, b) => b.score - a.score);
}

function pickFallbackTrack(room, excludeIds = new Set()) {
  const rawMood = String(room?.vibe?.dominantMood || room?.theme || "chill").trim().toLowerCase();
  const moodKey = moodAliasMap[rawMood] || rawMood;
  const moodFirst = fallbackTracksByMood[moodKey] || fallbackTracksByMood.chill;
  const pool = [
    moodFirst,
    ...Object.values(fallbackTracksByMood),
  ]
    .filter((track, idx, all) => track?.id && all.findIndex((row) => row.id === track.id) === idx)
    .filter((track) => !excludeIds.has(track.id) && isPlayableTrack(track));

  if (!pool.length) {
    return null;
  }

  const selected = pool[Math.floor(Math.random() * pool.length)] || pool[0];
  return {
    ...selected,
    durationMs: 0,
  };
}

async function fetchFallbackSpotifyTrackFromPool({
  accessToken,
  room,
  excludeIds = new Set(),
  failureTracker = null,
} = {}) {
  const rawMood = String(room?.vibe?.dominantMood || room?.theme || "chill").trim().toLowerCase();
  const moodKey = moodAliasMap[rawMood] || rawMood;
  const moodFirst = fallbackTracksByMood[moodKey] || fallbackTracksByMood.chill;
  const pool = dedupeTracksById([
    moodFirst,
    ...Object.values(fallbackTracksByMood),
  ]).filter((track) => track?.id && !excludeIds.has(track.id) && isPlayableTrack(track));

  for (const candidate of pool) {
    const trackId = String(candidate?.id || "").trim();
    if (!trackId) {
      continue;
    }

    const result = await fetchSpotifyTrackById({
      accessToken,
      trackId,
      includeMeta: true,
      failureTracker,
    });

    const track = result?.track || null;
    if (!track?.id || excludeIds.has(track.id) || !isPlayableTrack(track)) {
      continue;
    }

    return track;
  }

  return null;
}

function pickFallbackTrackByQuery(room, query, excludeIds = new Set()) {
  const normalizedQuery = normalizeTrackText(query);
  if (!normalizedQuery) {
    return pickFallbackTrack(room, excludeIds);
  }

  const candidates = dedupeTracksById(Object.values(fallbackTracksByMood));
  let bestTrack = null;
  let bestScore = -1;

  for (const candidate of candidates) {
    if (!candidate?.id || excludeIds.has(candidate.id) || !isPlayableTrack(candidate)) {
      continue;
    }

    const haystack = normalizeTrackText(`${candidate.name || ""} ${candidate.artist || ""}`);
    if (!haystack) {
      continue;
    }

    let score = 0;
    if (haystack.includes(normalizedQuery)) {
      score += 10;
    }

    for (const token of normalizedQuery.split(" ").filter(Boolean)) {
      if (haystack.includes(token)) {
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestTrack = candidate;
    }
  }

  if (bestTrack) {
    return {
      ...bestTrack,
      durationMs: 0,
    };
  }

  return pickFallbackTrack(room, excludeIds);
}

function resolveKnownTrackIdByQuery(query) {
  const normalizedQuery = normalizeTrackText(query);
  if (!normalizedQuery) {
    return "";
  }

  const candidates = dedupeTracksById(Object.values(fallbackTracksByMood));
  for (const candidate of candidates) {
    const candidateName = normalizeTrackText(candidate?.name || "");
    const candidateArtist = normalizeTrackText(candidate?.artist || "");
    if (!candidateName || !candidateArtist || !candidate?.id) {
      continue;
    }

    const fullText = `${candidateName} ${candidateArtist}`.trim();
    if (normalizedQuery.includes(fullText) || fullText.includes(normalizedQuery)) {
      return String(candidate.id);
    }

    const nameTokens = candidateName.split(" ").filter((token) => token.length >= 3);
    const artistTokens = candidateArtist.split(" ").filter((token) => token.length >= 3);
    const nameHits = nameTokens.filter((token) => normalizedQuery.includes(token)).length;
    const artistHits = artistTokens.filter((token) => normalizedQuery.includes(token)).length;

    if (nameHits >= Math.min(2, nameTokens.length) && artistHits >= 1) {
      return String(candidate.id);
    }
  }

  return "";
}

function emitRoomState(req, room, reason) {
  const io = req.app.locals.io;
  if (!io || !room) {
    return;
  }

  io.to(room.id).emit(SOCKET_EVENTS.ROOM_STATE, {
    room: toPublicRoom(room),
    reason,
  });
}

function collectPlayableQueueTracks(room, preferredTrackId = "") {
  const rows = Array.isArray(room?.queue) ? room.queue : [];
  const deduped = [];
  const seen = new Set();

  for (const track of rows) {
    if (!track?.id || !track?.uri || seen.has(track.id)) {
      continue;
    }

    seen.add(track.id);
    deduped.push(track);
  }

  if (!preferredTrackId) {
    return deduped;
  }

  const preferredIndex = deduped.findIndex((track) => track.id === preferredTrackId);
  if (preferredIndex <= 0) {
    return deduped;
  }

  const [preferred] = deduped.splice(preferredIndex, 1);
  deduped.unshift(preferred);
  return deduped;
}

function normalizePlaybackResult({ spotifyResult, playbackTarget, room, currentTrack } = {}) {
  const result = spotifyResult || { ok: false, skipped: true, reason: "unknown" };
  if (result.ok) {
    return result;
  }

  const playableQueue = collectPlayableQueueTracks(room, currentTrack?.id || "");
  const hasPlayableQueueTrack = playableQueue.length > 0;
  const availableDeviceCount = Number(playbackTarget?.availableDeviceCount) || 0;
  const playableDeviceCount = Array.isArray(playbackTarget?.playableDeviceIds)
    ? playbackTarget.playableDeviceIds.length
    : 0;
  const hasDeviceTarget = Boolean(playbackTarget?.deviceId) || playableDeviceCount > 0;

  if (!hasDeviceTarget && availableDeviceCount === 0) {
    return {
      ...result,
      reason: "no-available-device",
      detail: result.detail || "No Spotify playback device is currently available.",
    };
  }

  if (!currentTrack?.uri || (!hasPlayableQueueTrack && result.reason === "track-unplayable")) {
    return {
      ...result,
      reason: "no-playable-track",
      detail: result.detail || "No playable Spotify track is currently available.",
    };
  }

  return result;
}

async function syncRoomCurrentTrackToSpotify(room, actorUserId) {
  const currentTrack = toPublicRoom(room)?.playback?.currentTrack || null;
  if (!currentTrack?.uri) {
    return {
      currentTrack,
      playbackTarget: {
        accessToken: "",
        deviceId: "",
        availableDeviceCount: 0,
        hasActiveDevice: false,
      },
      spotifyResult: { ok: false, skipped: true, reason: "track-missing" },
    };
  }

  let playbackTarget = await resolveHostPlaybackTarget(room, actorUserId);
  const firstTry = await playSpotifyTrackOnTargets({
    accessToken: playbackTarget.accessToken,
    trackUri: currentTrack.uri,
    candidateDeviceIds: playbackTarget.playableDeviceIds,
  });

  let spotifyResult = firstTry.spotifyResult;
  if (firstTry.usedDeviceId && firstTry.usedDeviceId !== room.hostSpotifyDeviceId) {
    setHostPlaybackDevice({
      roomId: room.id,
      actorUserId: room.hostUserId || actorUserId,
      deviceId: firstTry.usedDeviceId,
    });
  }

  if (
    !spotifyResult.ok &&
    (spotifyResult.reason === "spotify-auth-expired"
      || spotifyResult.reason === "host-token-missing"
      || spotifyResult.reason === "missing-playback-input")
  ) {
    const refreshed = await retryPlaybackAfterHostTokenRefresh(
      room,
      actorUserId,
      playbackTarget?.deviceId,
      currentTrack.uri,
    );

    if (refreshed) {
      playbackTarget = refreshed.playbackTarget;
      spotifyResult = refreshed.spotifyResult;

      if (refreshed.usedDeviceId && refreshed.usedDeviceId !== room.hostSpotifyDeviceId) {
        setHostPlaybackDevice({
          roomId: room.id,
          actorUserId: room.hostUserId || actorUserId,
          deviceId: refreshed.usedDeviceId,
        });
      }
    }
  }

  return {
    currentTrack,
    playbackTarget,
    spotifyResult,
  };
}

async function callSpotifyPlayback({ accessToken, deviceId }, endpoint, method, body) {
  if (!accessToken) {
    return { ok: false, skipped: true, reason: "host-token-missing" };
  }

  const separator = endpoint.includes("?") ? "&" : "?";
  const deviceSuffix = deviceId
    ? `${separator}device_id=${encodeURIComponent(deviceId)}`
    : "";
  const url = `https://api.spotify.com/v1/me/player/${endpoint}${deviceSuffix}`;
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const detail = await response.text();
    const normalized = detail.toLowerCase();
    let reason = "spotify-playback-failed";
    if (response.status === 401) {
      reason = "spotify-auth-expired";
    } else if (
      normalized.includes("invalid access token") ||
      normalized.includes("token expired") ||
      normalized.includes("the access token expired")
    ) {
      reason = "spotify-auth-expired";
    } else if (normalized.includes("no active device") || response.status === 404) {
      reason = "no-active-device";
    } else if (normalized.includes("premium")) {
      reason = "premium-required";
    } else if (response.status === 429) {
      reason = "spotify-rate-limited";
    } else if (
      normalized.includes("not playable") ||
      normalized.includes("restriction violated") ||
      normalized.includes("track unavailable") ||
      normalized.includes("unavailable")
    ) {
      reason = "track-unplayable";
    }

    return {
      ok: false,
      skipped: false,
      status: response.status,
      reason,
      detail,
    };
  }

  return { ok: true };
}

async function transferSpotifyPlaybackToDevice({ accessToken, deviceId, play = false }) {
  if (!accessToken || !deviceId) {
    return { ok: false, skipped: true };
  }

  const response = await fetch("https://api.spotify.com/v1/me/player", {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      device_ids: [deviceId],
      play: Boolean(play),
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    return {
      ok: false,
      status: response.status,
      detail,
    };
  }

  return { ok: true };
}

async function fetchSpotifyDevices({ accessToken }) {
  if (!accessToken) {
    return [];
  }

  try {
    const response = await fetch("https://api.spotify.com/v1/me/player/devices", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      return [];
    }

    const payload = await response.json();
    return Array.isArray(payload?.devices) ? payload.devices : [];
  } catch {
    return [];
  }
}

function pickSpotifyPlaybackDeviceId(devices, preferredDeviceId) {
  const rows = Array.isArray(devices) ? devices : [];
  if (!rows.length) {
    return "";
  }

  const preferred = rows.find(
    (device) => device?.id === preferredDeviceId && !device?.is_restricted,
  );
  if (preferred?.id) {
    return preferred.id;
  }

  const active = rows.find((device) => device?.is_active && !device?.is_restricted);
  if (active?.id) {
    return active.id;
  }

  const firstPlayable = rows.find((device) => !device?.is_restricted);
  return firstPlayable?.id || "";
}

function listSpotifyPlayableDeviceIds(devices, preferredDeviceId) {
  const rows = Array.isArray(devices) ? devices : [];
  const ids = [];
  const seen = new Set();

  function pushId(value) {
    const id = String(value || "").trim();
    if (!id || seen.has(id)) {
      return;
    }
    seen.add(id);
    ids.push(id);
  }

  const preferred = rows.find(
    (device) => device?.id === preferredDeviceId && !device?.is_restricted,
  );
  pushId(preferred?.id);

  rows
    .filter((device) => device?.is_active && !device?.is_restricted)
    .forEach((device) => pushId(device?.id));

  rows
    .filter((device) => !device?.is_restricted)
    .forEach((device) => pushId(device?.id));

  return ids;
}

async function playSpotifyTrackOnTargets({
  accessToken,
  trackUri,
  candidateDeviceIds = [],
}) {
  if (!accessToken || !trackUri) {
    return {
      spotifyResult: { ok: false, skipped: true, reason: "missing-playback-input" },
      usedDeviceId: "",
    };
  }

  let lastResult = { ok: false, skipped: true, reason: "no-target-device" };
  const targetIds = Array.isArray(candidateDeviceIds)
    ? candidateDeviceIds.filter(Boolean)
    : [];

  for (const deviceId of targetIds) {
    const target = { accessToken, deviceId };

    await transferSpotifyPlaybackToDevice({ ...target, play: true });
    let result = await callSpotifyPlayback(target, "play", "PUT", {
      uris: [trackUri],
    });

    if (!result.ok && result.reason === "no-active-device") {
      await transferSpotifyPlaybackToDevice({ ...target, play: true });
      result = await callSpotifyPlayback(target, "play", "PUT", {
        uris: [trackUri],
      });
    }

    if (result.ok) {
      return {
        spotifyResult: result,
        usedDeviceId: deviceId,
      };
    }

    lastResult = result;
  }

  // Final fallback: ask Spotify to play on whichever device is currently active.
  const activeFallback = await callSpotifyPlayback(
    { accessToken, deviceId: "" },
    "play",
    "PUT",
    { uris: [trackUri] },
  );

  if (activeFallback.ok) {
    return {
      spotifyResult: activeFallback,
      usedDeviceId: "",
    };
  }

  return {
    spotifyResult: activeFallback && !activeFallback.ok ? activeFallback : lastResult,
    usedDeviceId: "",
  };
}

async function resolveHostPlaybackCredentials(room, actorUserId) {
  if (!room?.hostUserId) {
    if (actorUserId) {
      const actorSession = await ensureFreshSpotifySessionForUser(actorUserId, {
        minValidityMs: 90_000,
      });

      if (actorSession.ok && actorSession.accessToken) {
        return {
          accessToken: actorSession.accessToken,
          deviceId: room?.hostSpotifyDeviceId || "",
        };
      }
    }

    return {
      accessToken: room?.hostSpotifyAccessToken || "",
      deviceId: room?.hostSpotifyDeviceId || "",
    };
  }

  const hostSession = await ensureFreshSpotifySessionForUser(room.hostUserId, {
    minValidityMs: 90_000,
  });

  if (hostSession.ok && hostSession.accessToken) {
    syncRoomHostSpotifySession({
      roomId: room.id,
      accessToken: hostSession.accessToken,
      refreshToken: hostSession.refreshToken,
      tokenExpiresAt: hostSession.expiresAt,
    });

    return {
      accessToken: hostSession.accessToken,
      deviceId: room.hostSpotifyDeviceId || "",
    };
  }

  if (actorUserId) {
    const actorSession = await ensureFreshSpotifySessionForUser(actorUserId, {
      minValidityMs: 90_000,
    });

    if (actorSession.ok && actorSession.accessToken) {
      return {
        accessToken: actorSession.accessToken,
        deviceId: room.hostSpotifyDeviceId || "",
      };
    }
  }

  return {
    accessToken: room.hostSpotifyAccessToken || "",
    deviceId: room.hostSpotifyDeviceId || "",
  };
}

async function resolveHostPlaybackTarget(room, actorUserId, requestedDeviceId = "") {
  const credentials = await resolveHostPlaybackCredentials(room, actorUserId);
  if (!credentials?.accessToken) {
    return {
      accessToken: "",
      deviceId: "",
      availableDeviceCount: 0,
      hasActiveDevice: false,
    };
  }

  const devices = await fetchSpotifyDevices({ accessToken: credentials.accessToken });
  const selectedDeviceId = pickSpotifyPlaybackDeviceId(
    devices,
    String(requestedDeviceId || credentials.deviceId || ""),
  );
  const playableDeviceIds = listSpotifyPlayableDeviceIds(
    devices,
    String(requestedDeviceId || credentials.deviceId || selectedDeviceId),
  );

  return {
    accessToken: credentials.accessToken,
    deviceId: selectedDeviceId,
    playableDeviceIds,
    availableDeviceCount: devices.length,
    hasActiveDevice: devices.some((device) => Boolean(device?.is_active)),
  };
}

async function retryPlaybackAfterHostTokenRefresh(
  room,
  actorUserId,
  requestedDeviceId,
  trackUri,
) {
  if (!room?.hostUserId || !trackUri) {
    return null;
  }

  const refreshed = await ensureFreshSpotifySessionForUser(room.hostUserId, {
    minValidityMs: 0,
    forceRefresh: true,
  });

  if (!refreshed?.ok || !refreshed?.accessToken) {
    return null;
  }

  syncRoomHostSpotifySession({
    roomId: room.id,
    accessToken: refreshed.accessToken,
    refreshToken: refreshed.refreshToken,
    tokenExpiresAt: refreshed.expiresAt,
  });

  const playbackTarget = await resolveHostPlaybackTarget(
    room,
    actorUserId,
    requestedDeviceId,
  );

  const retryResult = await playSpotifyTrackOnTargets({
    accessToken: playbackTarget.accessToken,
    trackUri,
    candidateDeviceIds: playbackTarget.playableDeviceIds,
  });

  return {
    playbackTarget,
    spotifyResult: retryResult.spotifyResult,
    usedDeviceId: retryResult.usedDeviceId,
  };
}

async function checkSpotifyTokenHealth(accessToken) {
  const token = String(accessToken || "").trim();
  if (!token) {
    return { ok: false, status: 0, reason: "host-token-missing" };
  }

  try {
    const response = await fetch("https://api.spotify.com/v1/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.ok) {
      return { ok: true, status: response.status, reason: "ok" };
    }

    const reason = response.status === 401
      ? "spotify-auth-expired"
      : "spotify-token-unhealthy";
    return { ok: false, status: response.status, reason };
  } catch {
    return { ok: false, status: 0, reason: "spotify-token-health-network-failed" };
  }
}

async function fetchSpotifyAppAccessToken() {
  const now = Date.now();
  if (
    spotifyAppTokenCache.accessToken
    && spotifyAppTokenCache.expiresAt > now + SPOTIFY_APP_TOKEN_SKEW_MS
  ) {
    return {
      ok: true,
      accessToken: spotifyAppTokenCache.accessToken,
      status: 200,
      reason: "ok",
    };
  }

  const clientId = String(process.env.SPOTIFY_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.SPOTIFY_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return {
      ok: false,
      accessToken: "",
      status: 0,
      reason: "spotify-app-credentials-missing",
    };
  }

  try {
    const formBody = new URLSearchParams({
      grant_type: "client_credentials",
    });

    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      },
      body: formBody.toString(),
    });

    if (!response.ok) {
      return {
        ok: false,
        accessToken: "",
        status: response.status,
        reason: response.status === 401
          ? "spotify-app-auth-invalid"
          : "spotify-app-token-failed",
      };
    }

    const payload = await response.json();
    const accessToken = String(payload?.access_token || "").trim();
    const expiresInSec = Math.max(60, Number(payload?.expires_in) || 3600);
    if (!accessToken) {
      return {
        ok: false,
        accessToken: "",
        status: 500,
        reason: "spotify-app-token-empty",
      };
    }

    spotifyAppTokenCache = {
      accessToken,
      expiresAt: now + expiresInSec * 1000,
    };

    return {
      ok: true,
      accessToken,
      status: 200,
      reason: "ok",
    };
  } catch {
    return {
      ok: false,
      accessToken: "",
      status: 0,
      reason: "spotify-app-token-network-failed",
    };
  }
}

async function resolveUsableHostAccessToken(room, actorUserId) {
  const credentials = await resolveHostPlaybackCredentials(room, actorUserId);
  const currentToken = String(credentials?.accessToken || "").trim();
  if (!currentToken) {
    const appToken = await fetchSpotifyAppAccessToken();
    if (appToken.ok && appToken.accessToken) {
      return {
        accessToken: appToken.accessToken,
        source: "app-client-credentials",
        status: appToken.status,
        reason: appToken.reason,
      };
    }

    return {
      accessToken: "",
      source: "missing",
      status: 0,
      reason: "host-token-missing",
    };
  }

  const currentHealth = await checkSpotifyTokenHealth(currentToken);
  if (currentHealth.ok || currentHealth.status !== 401) {
    return {
      accessToken: currentToken,
      source: "resolved",
      status: currentHealth.status,
      reason: currentHealth.reason,
    };
  }

  if (room?.hostUserId) {
    const refreshedHost = await ensureFreshSpotifySessionForUser(room.hostUserId, {
      minValidityMs: 0,
      forceRefresh: true,
    });

    if (refreshedHost?.ok && refreshedHost?.accessToken) {
      syncRoomHostSpotifySession({
        roomId: room.id,
        accessToken: refreshedHost.accessToken,
        refreshToken: refreshedHost.refreshToken,
        tokenExpiresAt: refreshedHost.expiresAt,
      });

      const refreshedHostHealth = await checkSpotifyTokenHealth(refreshedHost.accessToken);
      if (refreshedHostHealth.ok || refreshedHostHealth.status !== 401) {
        return {
          accessToken: refreshedHost.accessToken,
          source: "host-refresh",
          status: refreshedHostHealth.status,
          reason: refreshedHostHealth.reason,
        };
      }
    }
  }

  if (actorUserId) {
    const refreshedActor = await ensureFreshSpotifySessionForUser(actorUserId, {
      minValidityMs: 0,
      forceRefresh: true,
    });

    if (refreshedActor?.ok && refreshedActor?.accessToken) {
      const refreshedActorHealth = await checkSpotifyTokenHealth(refreshedActor.accessToken);
      if (refreshedActorHealth.ok || refreshedActorHealth.status !== 401) {
        return {
          accessToken: refreshedActor.accessToken,
          source: "actor-refresh",
          status: refreshedActorHealth.status,
          reason: refreshedActorHealth.reason,
        };
      }
    }
  }

  const appToken = await fetchSpotifyAppAccessToken();
  if (appToken.ok && appToken.accessToken) {
    return {
      accessToken: appToken.accessToken,
      source: "app-client-credentials",
      status: appToken.status,
      reason: appToken.reason,
    };
  }

  return {
    accessToken: "",
    source: appToken.reason || "refresh-exhausted",
    status: appToken.status || 401,
    reason: appToken.reason || "spotify-auth-expired",
  };
}

router.get("/:roomId/current-track", async (req, res) => {
  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const publicRoom = toPublicRoom(room);
  const currentTrack = publicRoom?.playback?.currentTrack || null;

  return res.status(200).json({
    ok: true,
    roomVibe: publicRoom?.vibe || room?.vibe || null,
    room: publicRoom,
    track: currentTrack,
    hasPreview: Boolean(currentTrack?.previewUrl),
    isPlaying: Boolean(publicRoom?.playback?.isPlaying),
    progress: Number(publicRoom?.playback?.positionMs) || 0,
    duration:
      Number(publicRoom?.playback?.durationMs)
      || Number(currentTrack?.durationMs)
      || 0,
    source: "room-state",
  });
});

router.post("/:roomId/queue/add", async (req, res) => {
  const parsed = queueAddSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const strategy = parsed.data.strategy || "auto";
  const languagePlan = parsed.data.languagePlan || "default";
  const instant = Boolean(parsed.data.instant);
  const defaultCount = languagePlan === "tri-language"
    ? 3
    : (strategy === "mood" ? 1 : 5);
  const requestedCount = Math.max(
    1,
    Math.min(10, parsed.data.count || defaultCount),
  );
  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const historyDepth = strategy === "mood" ? 120 : QUEUE_RECENT_WINDOW_DEPTH;
  const existingIds = buildQueueExclusionIds(room, {
    includeCurrentTrack: true,
    includeHistory: true,
    historyDepth,
  });

  const useInstantFallback = instant
    && strategy === "mood"
    && requestedCount === 1
    && languagePlan !== "tri-language";

  const tokenResolution = await resolveUsableHostAccessToken(room, req.user?.sub);
  const accessToken = tokenResolution.accessToken;
  const spotifyMarket = tokenResolution.source === "app-client-credentials"
    ? ""
    : "from_token";

  if (!accessToken) {
    logSpotifyRouteWarning({
      route: "queue/add",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "token-resolution",
      reason: tokenResolution.reason,
      status: tokenResolution.status,
      source: tokenResolution.source,
    });

    return res.status(409).json({
      ok: false,
      addedCount: 0,
      requestedCount,
      partial: false,
      reason: tokenResolution.reason || "host-token-missing",
      stage: "token-resolution",
      message: "Spotify authorization is unavailable. Ask the host to reconnect Spotify and try again.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add",
        stage: "token-resolution",
        reason: tokenResolution.reason,
        status: tokenResolution.status,
        source: tokenResolution.source,
      }),
    });
  }

  if (useInstantFallback) {
    const seedTrack = pickFallbackTrack(room, new Set(existingIds));
    const seedTrackId = String(seedTrack?.id || "").trim();
    const instantResult = seedTrackId
      ? await fetchSpotifyTrackById({
        accessToken,
        trackId: seedTrackId,
        includeMeta: true,
      })
      : { track: null };
    const instantTrack = instantResult?.track || null;

    if (!instantTrack?.id || existingIds.has(instantTrack.id) || !isPlayableTrack(instantTrack)) {
      return res.status(409).json({
        ok: false,
        addedCount: 0,
        requestedCount,
        partial: false,
        reason: "queue-no-spotify-track",
        stage: "instant-spotify",
        message: "No Spotify track could be resolved right now for this room.",
      });
    }

    const updatedRoom = addTrackToQueue({
      roomId: room.id,
      track: instantTrack,
    });

    if (!updatedRoom) {
      return res.status(404).json({ ok: false, message: "Room not found" });
    }

    emitRoomState(req, updatedRoom, "queue-track-added-instant");
    return res.status(200).json({
      ok: true,
      room: toPublicRoom(updatedRoom),
      track: instantTrack,
      tracks: [instantTrack],
      addedCount: 1,
      requestedCount,
      partial: false,
      reason: "queue-add-instant-ok",
      stage: "instant-spotify",
      recommendationSource: "spotify-instant",
      strategy,
      languagePlan,
      selectionStages: ["instant-spotify"],
      languageMix: {
        [detectTrackLanguageBucket(instantTrack)]: 1,
      },
    });
  }

  const spotifyFailures = createSpotifyFailureTracker();

  if (languagePlan === "tri-language") {
    const triSelectionStages = [];
    const triAddedTracks = [];
    const triLanguageCounts = { ...room?.languageHistoryCounts };
    for (const existingTrack of room.queue || []) {
      const bucket = detectTrackLanguageBucket(existingTrack);
      triLanguageCounts[bucket] = Number(triLanguageCounts[bucket] || 0) + 1;
    }

    let roomAfterTriQueue = room;
    const triQueueExcludeIds = buildQueueExclusionIds(room, {
      includeCurrentTrack: true,
      includeHistory: false,
      historyDepth: 0,
    });
    const triSeenIds = new Set(triQueueExcludeIds);
    const moodKeyForTri = getMoodKey(room);
    const triLanguageOffset = Math.max(0, Number(room?.trackHistoryIds?.length || 0));

    function buildTriLanguageFallbackQueries(bucket) {
      if (bucket === "hindi") {
        return [
          `${moodKeyForTri} hindi songs`,
        ];
      }

      if (bucket === "kannada") {
        return [
          `${moodKeyForTri} kannada songs`,
        ];
      }

      return [
        `${moodKeyForTri} english songs`,
      ];
    }

    async function fetchTriLanguageBucketTrack(bucket, seedOffset = 0) {
      const seedRows = rotateRows(
        getMoodLanguageSongPool(roomAfterTriQueue, bucket),
        seedOffset,
      ).slice(0, 2);

      for (const seed of seedRows) {
        const query = buildSpotifyTrackArtistQuery(seed) || String(seed || "").trim();
        if (!query) {
          continue;
        }

        const result = await searchFirstSpotifyTrack({
          accessToken,
          query,
          excludeIds: triSeenIds,
          includeMeta: true,
          failureTracker: spotifyFailures,
          market: spotifyMarket,
        });

        if (Number(result?.status) === 429) {
          return null;
        }

        const track = result?.track
          ? {
            ...result.track,
            languageHint: bucket,
          }
          : null;

        if (track?.id && !triSeenIds.has(track.id) && isPlayableTrack(track)) {
          return track;
        }
      }

      const fallbackQueries = buildTriLanguageFallbackQueries(bucket);
      for (const query of fallbackQueries) {
        const result = await searchFirstSpotifyTrack({
          accessToken,
          query,
          excludeIds: triSeenIds,
          includeMeta: true,
          failureTracker: spotifyFailures,
          market: spotifyMarket,
        });

        if (Number(result?.status) === 429) {
          return null;
        }

        const track = result?.track
          ? {
            ...result.track,
            languageHint: bucket,
          }
          : null;

        if (track?.id && !triSeenIds.has(track.id) && isPlayableTrack(track)) {
          return track;
        }
      }

      return null;
    }

    const triAttempts = [];
    for (let index = 0; index < requestedCount; index += 1) {
      const bucket = CORE_LANGUAGE_BUCKETS[(triLanguageOffset + index) % CORE_LANGUAGE_BUCKETS.length];
      triAttempts.push({ bucket, seedOffset: triLanguageOffset + index });
      const strictTrack = await fetchTriLanguageBucketTrack(bucket, triLanguageOffset + index);

      if (!strictTrack?.id) {
        triSelectionStages.push(`${bucket}-unfilled`);
        continue;
      }

      const previousQueueLength = Array.isArray(roomAfterTriQueue.queue)
        ? roomAfterTriQueue.queue.length
        : 0;
      const updatedRoom = addTrackToQueue({
        roomId: room.id,
        track: strictTrack,
        allowHistoryRepeat: true,
      });

      if (!updatedRoom) {
        triSelectionStages.push(`${bucket}-store-missing`);
        continue;
      }

      const nextQueueLength = Array.isArray(updatedRoom.queue)
        ? updatedRoom.queue.length
        : 0;
      if (nextQueueLength <= previousQueueLength) {
        triSeenIds.add(strictTrack.id);
        triSelectionStages.push(`${bucket}-store-rejected`);
        continue;
      }

      roomAfterTriQueue = updatedRoom;
      triAddedTracks.push(strictTrack);
      triSeenIds.add(strictTrack.id);
      triSelectionStages.push(`${bucket}-strict`);
      triLanguageCounts[bucket] = Number(triLanguageCounts[bucket] || 0) + 1;

      // Tiny spacing keeps tri-language pack below bursty request patterns.
      await waitMs(220);
    }

    if (triAddedTracks.length < requestedCount && isSpotifyRateLimited(spotifyFailures)) {
      await waitMs(1100);

      for (const attempt of triAttempts) {
        if (triAddedTracks.length >= requestedCount) {
          break;
        }

        const alreadyAddedForBucket = triSelectionStages.some((stage) => stage === `${attempt.bucket}-strict`);
        if (alreadyAddedForBucket) {
          continue;
        }

        const retryTrack = await fetchTriLanguageBucketTrack(attempt.bucket, attempt.seedOffset + 19);
        if (!retryTrack?.id) {
          continue;
        }

        const previousQueueLength = Array.isArray(roomAfterTriQueue.queue)
          ? roomAfterTriQueue.queue.length
          : 0;
        const updatedRoom = addTrackToQueue({
          roomId: room.id,
          track: retryTrack,
          allowHistoryRepeat: true,
        });

        if (!updatedRoom) {
          continue;
        }

        const nextQueueLength = Array.isArray(updatedRoom.queue)
          ? updatedRoom.queue.length
          : 0;
        if (nextQueueLength <= previousQueueLength) {
          triSeenIds.add(retryTrack.id);
          continue;
        }

        roomAfterTriQueue = updatedRoom;
        triAddedTracks.push(retryTrack);
        triSeenIds.add(retryTrack.id);
        triSelectionStages.push(`${attempt.bucket}-strict-retry`);
        triLanguageCounts[attempt.bucket] = Number(triLanguageCounts[attempt.bucket] || 0) + 1;
        await waitMs(220);
      }
    }

    if (triAddedTracks.length < requestedCount) {
      logSpotifyRouteWarning({
        route: "queue/add",
        roomId: room.id,
        actorUserId: req.user?.sub,
        stage: "tri-language-selection",
        reason: "tri-language-incomplete",
        status: 409,
        source: tokenResolution.source,
        tracker: spotifyFailures,
      });

      return res.status(409).json({
        ok: false,
        addedCount: triAddedTracks.length,
        requestedCount,
        partial: triAddedTracks.length > 0,
        reason: "tri-language-incomplete",
        stage: "tri-language-selection",
        message: "Could not resolve all 3 language tracks right now. Please retry in a moment.",
        languagePlan,
        selectionStages: triSelectionStages,
        debug: buildSafeSpotifyDebug({
          route: "queue/add",
          stage: "tri-language-selection",
          reason: "tri-language-incomplete",
          status: 409,
          source: tokenResolution.source,
          tracker: spotifyFailures,
        }),
      });
    }

    emitRoomState(req, roomAfterTriQueue, "queue-track-added-tri-language");
    return res.status(200).json({
      ok: true,
      room: toPublicRoom(roomAfterTriQueue),
      track: triAddedTracks[0],
      tracks: triAddedTracks,
      addedCount: triAddedTracks.length,
      requestedCount,
      partial: false,
      reason: "queue-add-ok",
      stage: "tri-language-selection",
      recommendationSource: "tri-language-strict",
      strategy,
      languagePlan,
      selectionStages: triSelectionStages,
      languageMix: {
        english: 1,
        hindi: 1,
        kannada: 1,
      },
    });
  }

  const isFastQueueMode = strategy === "mood" && requestedCount <= 3;
  const queueCandidateStats = {
    total: 0,
    playable: 0,
  };

  const queuePlan = await buildGeminiQueueQueries(room);
  const primaryQueries = dedupeQueryRows([
    ...queuePlan.queries,
    ...getBaseMoodQueries(room),
    ...getLanguageBalancedQueryRows(room),
    `${room?.vibe?.dominantMood || room?.theme || "chill"} latest songs`,
    `${room?.vibe?.dominantMood || room?.theme || "chill"} underrated songs`,
  ]);
  const emergencyQueries = dedupeQueryRows([
    ...getEmergencyQueries(room),
    ...getBaseMoodQueries(room),
    ...getLanguageBalancedQueryRows(room),
  ]);

  async function buildCandidates(excludeIds, useEmergency = false) {
    const curatedCandidates = await fetchCuratedMoodTracks({
      accessToken,
      room,
      excludeIds,
      desiredCount: Math.max(8, requestedCount * 3),
      failureTracker: spotifyFailures,
      market: spotifyMarket,
    });
    const searchCandidates = await searchMoodTracks({
      accessToken,
      queries: useEmergency ? emergencyQueries : primaryQueries,
      excludeIds,
      failureTracker: spotifyFailures,
      market: spotifyMarket,
    });
    const recommendationCandidates = isFastQueueMode
      ? []
      : await fetchRecommendationTracks({
        accessToken,
        room,
        excludeIds,
        failureTracker: spotifyFailures,
        market: spotifyMarket,
      });

    const deduped = dedupeTracksById([
      ...curatedCandidates,
      ...searchCandidates,
      ...recommendationCandidates,
    ]);
    const playable = deduped.filter((track) => isPlayableTrack(track));
    queueCandidateStats.total += deduped.length;
    queueCandidateStats.playable += playable.length;
    return playable;
  }

  const freshExcludeIds = new Set(existingIds);
  const noRepeatIds = new Set(existingIds);
  let roomAfterQueue = room;
  const addedTracks = [];
  const selectedLanguageCounts = { ...room?.languageHistoryCounts };
  for (const existingTrack of room.queue || []) {
    const bucket = detectTrackLanguageBucket(existingTrack);
    selectedLanguageCounts[bucket] = Number(selectedLanguageCounts[bucket] || 0) + 1;
  }

  const selectionStages = [];
  const candidateCache = new Map();
  const languageOffset = Math.max(0, Number(room?.trackHistoryIds?.length || 0));

  function pickLeastRepresentedLanguageBucket(counts) {
    let selected = CORE_LANGUAGE_BUCKETS[0];
    let minCount = Number.POSITIVE_INFINITY;

    for (const bucket of CORE_LANGUAGE_BUCKETS) {
      const value = Number(counts?.[bucket] || 0);
      if (value < minCount) {
        minCount = value;
        selected = bucket;
      }
    }

    return selected;
  }

  const ladderStages = languagePlan === "tri-language"
    ? [
      {
        key: "curated-fresh",
        label: "curated-fresh",
        excludeIds: freshExcludeIds,
        source: "curated",
      },
      {
        key: "curated-queue",
        label: "curated-queue",
        excludeIds: noRepeatIds,
        source: "curated",
      },
    ]
    : [
      {
        key: "curated-fresh",
        label: "curated-fresh",
        excludeIds: freshExcludeIds,
        source: "curated",
      },
      {
        key: "curated-queue",
        label: "curated-queue",
        excludeIds: noRepeatIds,
        source: "curated",
      },
      {
        key: "fresh-primary",
        label: "fresh-primary",
        excludeIds: freshExcludeIds,
        useEmergency: false,
      },
      {
        key: "fresh-emergency",
        label: "fresh-emergency",
        excludeIds: freshExcludeIds,
        useEmergency: true,
      },
      {
        key: "queue-primary",
        label: "queue-primary",
        excludeIds: noRepeatIds,
        useEmergency: false,
      },
      {
        key: "queue-emergency",
        label: "queue-emergency",
        excludeIds: noRepeatIds,
        useEmergency: true,
      },
    ];

  async function getCachedCandidates(stage) {
    if (!candidateCache.has(stage.key)) {
      const discovered = stage.source === "curated"
        ? await fetchCuratedMoodTracks({
          accessToken,
          room,
          excludeIds: stage.excludeIds,
          desiredCount: languagePlan === "tri-language"
            ? Math.max(6, requestedCount * 2)
            : Math.max(9, requestedCount * 4),
          failureTracker: spotifyFailures,
          market: spotifyMarket,
        })
        : await buildCandidates(stage.excludeIds, stage.useEmergency);
      candidateCache.set(stage.key, discovered);

      if (stage.source === "curated") {
        queueCandidateStats.total += discovered.length;
        queueCandidateStats.playable += discovered.filter((track) => isPlayableTrack(track)).length;
      }
    }

    return candidateCache.get(stage.key) || [];
  }

  function removeTrackFromCachedCandidates(trackId) {
    for (const [key, rows] of candidateCache.entries()) {
      candidateCache.set(
        key,
        rows.filter((track) => track?.id !== trackId),
      );
    }
  }

  async function fetchStrictLanguageTrack(languageBucket, excludeIdsSet) {
    const seedRows = rotateRows(
      getMoodLanguageSongPool(roomAfterQueue, languageBucket),
      languageOffset + addedTracks.length,
    ).slice(0, 9);

    const localExcludeIds = new Set(excludeIdsSet);
    for (const seedQuery of seedRows) {
      const query = buildSpotifyTrackArtistQuery(seedQuery) || String(seedQuery || "").trim();
      if (!query) {
        continue;
      }

      const result = await searchFirstSpotifyTrack({
        accessToken,
        query,
        excludeIds: localExcludeIds,
        includeMeta: true,
        failureTracker: spotifyFailures,
        market: spotifyMarket,
      });

      const foundTrack = result?.track
        ? {
          ...result.track,
          languageHint: result.track.languageHint || languageBucket,
        }
        : null;

      if (!foundTrack?.id || !isPlayableTrack(foundTrack) || noRepeatIds.has(foundTrack.id)) {
        continue;
      }

      if (detectTrackLanguageBucket(foundTrack) !== languageBucket) {
        continue;
      }

      return foundTrack;
    }

    return null;
  }

  for (let index = 0; index < requestedCount; index += 1) {
    let safeTrack = null;
    let selectedStage = "fallback-curated";
    const targetLanguageBucket = languagePlan === "tri-language"
      ? CORE_LANGUAGE_BUCKETS[(languageOffset + index) % CORE_LANGUAGE_BUCKETS.length]
      : pickLeastRepresentedLanguageBucket(selectedLanguageCounts);

    for (const stage of ladderStages) {
      const candidates = await getCachedCandidates(stage);
      const candidatePool = candidates.filter(
        (track) => (
          isPlayableTrack(track)
          && track?.id
          && !stage.excludeIds.has(track.id)
          && !noRepeatIds.has(track.id)
        ),
      );

      const preferredLanguagePool = candidatePool.filter(
        (track) => detectTrackLanguageBucket(track) === targetLanguageBucket,
      );
      const finalCandidatePool = preferredLanguagePool.length
        ? preferredLanguagePool
        : candidatePool;

      if (!finalCandidatePool.length) {
        continue;
      }

      let best = null;
      if (stage.source === "curated") {
        best = finalCandidatePool[0] || null;
      } else {
        const ranked = rankQueueCandidates(finalCandidatePool, roomAfterQueue, {
          strategy,
          selectedLanguageCounts,
          targetLanguageBucket,
        });

        best = ranked[0]?.track || null;
      }

      if (best?.id) {
        safeTrack = best;
        if (languagePlan === "tri-language" && !preferredLanguagePool.length) {
          best.languageHint = best.languageHint || targetLanguageBucket;
          selectedStage = `${stage.label}-relaxed`;
        } else {
          selectedStage = stage.label;
        }
        break;
      }
    }

    if (!safeTrack) {
      if (languagePlan === "tri-language") {
        safeTrack = await fetchStrictLanguageTrack(
          targetLanguageBucket,
          new Set([...freshExcludeIds, ...noRepeatIds]),
        );

        if (safeTrack?.id) {
          selectedStage = "strict-language-recovery";
        } else {
          selectionStages.push("tri-language-unfilled");
          continue;
        }
      }
    }

    if (!safeTrack) {
      const fallbackSeedTrack = pickFallbackTrack(roomAfterQueue, noRepeatIds);
      const fallbackSeedId = String(fallbackSeedTrack?.id || "").trim();
      if (fallbackSeedId) {
        const fallbackResult = await fetchSpotifyTrackById({
          accessToken,
          trackId: fallbackSeedId,
          includeMeta: true,
          failureTracker: spotifyFailures,
        });
        const spotifyFallbackTrack = fallbackResult?.track || null;
        if (
          spotifyFallbackTrack?.id
          && !noRepeatIds.has(spotifyFallbackTrack.id)
          && isPlayableTrack(spotifyFallbackTrack)
        ) {
          safeTrack = spotifyFallbackTrack;
          selectedStage = "spotify-id-fallback";
        }
      }
    }

    if (!safeTrack || !isPlayableTrack(safeTrack) || noRepeatIds.has(safeTrack.id)) {
      selectionStages.push("unfilled");
      continue;
    }

    const previousQueueLength = Array.isArray(roomAfterQueue.queue)
      ? roomAfterQueue.queue.length
      : 0;
    const updatedRoom = addTrackToQueue({
      roomId: room.id,
      track: safeTrack,
    });

    if (!updatedRoom) {
      selectionStages.push("store-missing-room");
      continue;
    }

    const nextQueueLength = Array.isArray(updatedRoom.queue)
      ? updatedRoom.queue.length
      : 0;
    if (nextQueueLength <= previousQueueLength) {
      noRepeatIds.add(safeTrack.id);
      freshExcludeIds.add(safeTrack.id);
      removeTrackFromCachedCandidates(safeTrack.id);
      selectionStages.push("store-rejected-duplicate");
      continue;
    }

    roomAfterQueue = updatedRoom;
    addedTracks.push(safeTrack);
    selectionStages.push(selectedStage);

    const bucket = detectTrackLanguageBucket(safeTrack);
    selectedLanguageCounts[bucket] = Number(selectedLanguageCounts[bucket] || 0) + 1;

    freshExcludeIds.add(safeTrack.id);
    noRepeatIds.add(safeTrack.id);
    removeTrackFromCachedCandidates(safeTrack.id);
  }

  if (addedTracks.length < requestedCount && isSpotifyRateLimited(spotifyFailures)) {
    const recoveryExcludeIds = new Set([
      roomAfterQueue?.playback?.currentTrackId,
      ...(roomAfterQueue?.queue || []).map((track) => track?.id).filter(Boolean),
    ].filter(Boolean));

    while (addedTracks.length < requestedCount) {
      const recoveryTrack = await fetchFallbackSpotifyTrackFromPool({
        accessToken,
        room: roomAfterQueue,
        excludeIds: recoveryExcludeIds,
        failureTracker: spotifyFailures,
      });

      if (!recoveryTrack?.id) {
        break;
      }

      const previousQueueLength = Array.isArray(roomAfterQueue.queue)
        ? roomAfterQueue.queue.length
        : 0;

      const targetLanguageBucket = languagePlan === "tri-language"
        ? CORE_LANGUAGE_BUCKETS[(languageOffset + addedTracks.length) % CORE_LANGUAGE_BUCKETS.length]
        : "";

      const trackForRecovery = languagePlan === "tri-language"
        ? {
          ...recoveryTrack,
          languageHint: targetLanguageBucket || recoveryTrack.languageHint || "",
        }
        : recoveryTrack;

      const updatedRoom = addTrackToQueue({
        roomId: room.id,
        track: trackForRecovery,
        allowHistoryRepeat: true,
      });

      if (!updatedRoom) {
        break;
      }

      const nextQueueLength = Array.isArray(updatedRoom.queue)
        ? updatedRoom.queue.length
        : 0;
      recoveryExcludeIds.add(recoveryTrack.id);

      if (nextQueueLength <= previousQueueLength) {
        continue;
      }

      roomAfterQueue = updatedRoom;
      addedTracks.push(trackForRecovery);
      selectionStages.push("rate-limit-recovery");

      const bucket = detectTrackLanguageBucket(trackForRecovery);
      selectedLanguageCounts[bucket] = Number(selectedLanguageCounts[bucket] || 0) + 1;
      freshExcludeIds.add(trackForRecovery.id);
      noRepeatIds.add(trackForRecovery.id);
    }
  }

  if (!addedTracks.length) {
    const queueFailureReason = queueCandidateStats.total > 0 && queueCandidateStats.playable === 0
      ? "queue-no-playable-candidate"
      : "queue-no-unique-track";
    logSpotifyRouteWarning({
      route: "queue/add",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "candidate-selection",
      reason: queueFailureReason,
      status: 409,
      source: tokenResolution.source,
      tracker: spotifyFailures,
    });

    return res.status(409).json({
      ok: false,
      addedCount: 0,
      requestedCount,
      partial: false,
      reason: queueFailureReason,
      stage: "candidate-selection",
      message: "No unique new track available right now for this room. Try a mood update or search/link add.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add",
        stage: "candidate-selection",
        reason: queueFailureReason,
        status: 409,
        source: tokenResolution.source,
        tracker: spotifyFailures,
      }),
    });
  }

  emitRoomState(req, roomAfterQueue, "queue-track-added");

  const languageMix = Object.fromEntries(
    Object.entries(selectedLanguageCounts).sort((a, b) => b[1] - a[1]),
  );

  return res.status(200).json({
    ok: true,
    room: toPublicRoom(roomAfterQueue),
    track: addedTracks[0],
    tracks: addedTracks,
    addedCount: addedTracks.length,
    requestedCount,
    partial: addedTracks.length < requestedCount,
    reason: addedTracks.length < requestedCount ? "queue-partial-add" : "queue-add-ok",
    stage: addedTracks.length < requestedCount ? "candidate-selection-partial" : "candidate-selection",
    recommendationSource: queuePlan.source,
    strategy,
    languagePlan,
    selectionStages,
    languageMix,
  });
});

router.post("/:roomId/queue/add-search", async (req, res) => {
  const parsed = queueSearchSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const tokenResolution = await resolveUsableHostAccessToken(room, req.user?.sub);
  const accessToken = tokenResolution.accessToken;
  const queueOnlyExcludeIds = new Set([
    ...(room.queue || []).map((track) => track?.id).filter(Boolean),
    room?.playback?.currentTrackId,
  ].filter(Boolean));
  if (!accessToken) {
    logSpotifyRouteWarning({
      route: "queue/add-search",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "token-resolution",
      reason: tokenResolution.reason,
      status: tokenResolution.status,
      source: tokenResolution.source,
    });

    return res.status(409).json({
      ok: false,
      message: "Host Spotify session missing. Ask the host to reconnect Spotify.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add-search",
        stage: "token-resolution",
        reason: tokenResolution.reason,
        status: tokenResolution.status,
        source: tokenResolution.source,
      }),
    });
  }

  const spotifyFailures = createSpotifyFailureTracker();
  const preferredMarket = tokenResolution.source === "app-client-credentials"
    ? ""
    : "from_token";
  const normalizedQuery = buildSpotifyTrackArtistQuery(parsed.data.query) || "";
  const rawQuery = String(parsed.data.query || "").trim();
  const broadQuery = rawQuery.replace(/[|]+/g, " ").replace(/\s*-\s*/g, " ").replace(/\s+/g, " ").trim();

  const existingIds = new Set(queueOnlyExcludeIds);

  let selectedTrack = null;
  let finalSearchMeta = null;

  const queryAttempts = tokenResolution.source === "app-client-credentials"
    ? [
      { query: normalizedQuery, excludeIds: existingIds, market: preferredMarket },
      { query: rawQuery, excludeIds: existingIds, market: preferredMarket },
      { query: broadQuery, excludeIds: existingIds, market: preferredMarket },
      { query: rawQuery, excludeIds: new Set(), market: "" },
    ]
    : [
      { query: normalizedQuery, excludeIds: existingIds, market: preferredMarket },
      { query: rawQuery, excludeIds: existingIds, market: preferredMarket },
      { query: broadQuery, excludeIds: existingIds, market: preferredMarket },
      { query: normalizedQuery, excludeIds: new Set(), market: preferredMarket },
      { query: rawQuery, excludeIds: new Set(), market: preferredMarket },
      { query: broadQuery, excludeIds: new Set(), market: preferredMarket },
      { query: rawQuery, excludeIds: new Set(), market: "" },
    ];

  let hitRateLimit = false;

  for (const attempt of queryAttempts.filter((row) => String(row.query || "").trim().length > 0)) {
    const searchResult = await searchFirstSpotifyTrack({
      accessToken,
      query: attempt.query,
      excludeIds: attempt.excludeIds,
      includeMeta: true,
      failureTracker: spotifyFailures,
      market: attempt.market,
    });

    if (searchResult?.track?.id) {
      selectedTrack = searchResult.track;
      finalSearchMeta = searchResult;
      break;
    }

    finalSearchMeta = searchResult;

    if (Number(searchResult?.status) === 429) {
      hitRateLimit = true;
      break;
    }
  }

  const fallbackTrackId = extractSpotifyTrackId(parsed.data.query);
  const directIdFallbackResult = !selectedTrack && fallbackTrackId
    ? await fetchSpotifyTrackById({
      accessToken,
      trackId: fallbackTrackId,
      includeMeta: true,
      failureTracker: spotifyFailures,
    })
    : null;
  const knownTrackId = !selectedTrack && !fallbackTrackId
    ? resolveKnownTrackIdByQuery(rawQuery)
    : "";
  const knownTrackFallbackResult = !selectedTrack && knownTrackId
    ? await fetchSpotifyTrackById({
      accessToken,
      trackId: knownTrackId,
      includeMeta: true,
      failureTracker: spotifyFailures,
    })
    : null;

  const fallbackTrack = (
    selectedTrack
    || directIdFallbackResult?.track
    || knownTrackFallbackResult?.track
    || null
  );

  if (!fallbackTrack) {
    const debugReason = (
      directIdFallbackResult?.reason
      || knownTrackFallbackResult?.reason
      || finalSearchMeta?.reason
      || "spotify-search-empty"
    );
    const debugStatus = (
      directIdFallbackResult?.status
      || knownTrackFallbackResult?.status
      || finalSearchMeta?.status
      || (hitRateLimit ? 429 : 404)
    );
    logSpotifyRouteWarning({
      route: "queue/add-search",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "search-track",
      reason: debugReason,
      status: debugStatus,
      source: tokenResolution.source,
      tracker: spotifyFailures,
    });

    return res.status(Number(debugStatus) === 429 ? 429 : 404).json({
      ok: false,
      message: Number(debugStatus) === 429
        ? "Spotify search is rate limited right now. Please try again in a few seconds."
        : "No matching track found for your search.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add-search",
        stage: "search-track",
        reason: debugReason,
        status: debugStatus,
        source: tokenResolution.source,
        tracker: spotifyFailures,
      }),
    });
  }

  if (existingIds.has(fallbackTrack.id)) {
    return res.status(409).json({
      ok: false,
      message: "This track was already added earlier in this room. Try a different song.",
    });
  }

  const roomAfterQueue = addTrackToQueue({
    roomId: room.id,
    track: fallbackTrack,
  });

  emitRoomState(req, roomAfterQueue, "queue-track-added-search");
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(roomAfterQueue),
    track: fallbackTrack,
    source: "search",
  });
});

router.post("/:roomId/queue/add-link", async (req, res) => {
  const parsed = queueLinkSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const room = getRoomById(req.params.roomId);
  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const tokenResolution = await resolveUsableHostAccessToken(room, req.user?.sub);
  const accessToken = tokenResolution.accessToken;
  if (!accessToken) {
    logSpotifyRouteWarning({
      route: "queue/add-link",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "token-resolution",
      reason: tokenResolution.reason,
      status: tokenResolution.status,
      source: tokenResolution.source,
    });

    return res.status(409).json({
      ok: false,
      message: "Host Spotify session missing. Ask the host to reconnect Spotify.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add-link",
        stage: "token-resolution",
        reason: tokenResolution.reason,
        status: tokenResolution.status,
        source: tokenResolution.source,
      }),
    });
  }

  const spotifyFailures = createSpotifyFailureTracker();

  const trackId = extractSpotifyTrackId(parsed.data.spotifyUrl);
  if (!trackId) {
    return res.status(400).json({
      ok: false,
      message: "Invalid Spotify track link or URI.",
    });
  }

  const trackResult = await fetchSpotifyTrackById({
    accessToken,
    trackId,
    includeMeta: true,
    failureTracker: spotifyFailures,
  });
  const selectedTrack = trackResult.track;
  if (!selectedTrack) {
    logSpotifyRouteWarning({
      route: "queue/add-link",
      roomId: room.id,
      actorUserId: req.user?.sub,
      stage: "link-track-fetch",
      reason: trackResult.reason,
      status: trackResult.status,
      source: tokenResolution.source,
      tracker: spotifyFailures,
    });

    return res.status(404).json({
      ok: false,
      message: "Spotify track could not be fetched from the provided link.",
      debug: buildSafeSpotifyDebug({
        route: "queue/add-link",
        stage: "link-track-fetch",
        reason: trackResult.reason,
        status: trackResult.status,
        source: tokenResolution.source,
        tracker: spotifyFailures,
      }),
    });
  }

  const existingIds = new Set([
    ...(room.queue || []).map((track) => track?.id).filter(Boolean),
    room?.playback?.currentTrackId,
  ].filter(Boolean));

  if (existingIds.has(selectedTrack.id)) {
    return res.status(409).json({
      ok: false,
      message: "This track was already added earlier in this room. Paste a new track link.",
    });
  }

  const roomAfterQueue = addTrackToQueue({
    roomId: room.id,
    track: selectedTrack,
  });

  emitRoomState(req, roomAfterQueue, "queue-track-added-link");
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(roomAfterQueue),
    track: selectedTrack,
    source: "link",
  });
});

router.delete("/:roomId/queue/:trackId", async (req, res) => {
  const actorName = req.user?.displayName || "listener";
  const removed = removeTrackFromQueue({
    roomId: req.params.roomId,
    actorName,
    trackId: req.params.trackId,
  });

  if (!removed?.room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  if (removed.error) {
    return res.status(404).json({ ok: false, message: removed.error });
  }

  let spotify = null;
  if (removed.removedCurrentTrack) {
    const synced = await syncRoomCurrentTrackToSpotify(removed.room, req.user?.sub);
    spotify = {
      ...normalizePlaybackResult({
        spotifyResult: synced.spotifyResult,
        playbackTarget: synced.playbackTarget,
        room: removed.room,
        currentTrack: synced.currentTrack,
      }),
      deviceId: synced.playbackTarget?.deviceId || "",
      availableDeviceCount: synced.playbackTarget?.availableDeviceCount || 0,
      hasActiveDevice: Boolean(synced.playbackTarget?.hasActiveDevice),
    };
  }

  emitRoomState(
    req,
    removed.room,
    removed.removedCurrentTrack ? "queue-track-removed-current" : "queue-track-removed",
  );

  return res.status(200).json({
    ok: true,
    room: toPublicRoom(removed.room),
    removedTrackId: removed.removedTrackId,
    removedCurrentTrack: Boolean(removed.removedCurrentTrack),
    ...(spotify ? { spotify } : {}),
  });
});

router.post("/:roomId/host-device", (req, res) => {
  const parsed = hostDeviceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const { room, error } = setHostPlaybackDevice({
    roomId: req.params.roomId,
    actorUserId: req.user?.sub,
    deviceId: parsed.data.deviceId,
  });

  if (!room) {
    return res.status(error === "Room not found" ? 404 : 403).json({
      ok: false,
      message: error || "Unable to register playback device",
    });
  }

  emitRoomState(req, room, "host-device-registered");
  return res.status(200).json({ ok: true, room: toPublicRoom(room) });
});

router.post("/:roomId/play", async (req, res) => {
  const parsed = playSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const actorName = req.user?.displayName || "listener";
  let room = setPlaybackState({
    roomId: req.params.roomId,
    actorName,
    isPlaying: true,
    trackId: parsed.data.trackId,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  if (parsed.data.deviceId) {
    setHostPlaybackDevice({
      roomId: room.id,
      actorUserId: room.hostUserId || req.user?.sub,
      deviceId: parsed.data.deviceId,
    });
  }

  let currentTrack = toPublicRoom(room).playback.currentTrack;
  if (!currentTrack?.uri) {
    const playableTrack = (room.queue || []).find((track) => track?.uri);
    if (playableTrack?.id) {
      const switched = setPlaybackState({
        roomId: req.params.roomId,
        actorName,
        isPlaying: true,
        trackId: playableTrack.id,
      });
      if (switched) {
        room = switched;
        currentTrack = toPublicRoom(room).playback.currentTrack;
      }
    }
  }
  let spotifyResult = { ok: false, skipped: true, reason: "track-missing" };
  let playbackTarget = await resolveHostPlaybackTarget(
    room,
    req.user?.sub,
    parsed.data.deviceId,
  );

  if (playbackTarget.deviceId && playbackTarget.deviceId !== room.hostSpotifyDeviceId) {
    setHostPlaybackDevice({
      roomId: room.id,
      actorUserId: room.hostUserId || req.user?.sub,
      deviceId: playbackTarget.deviceId,
    });
  }

  if (currentTrack?.uri) {
    const firstTry = await playSpotifyTrackOnTargets({
      accessToken: playbackTarget.accessToken,
      trackUri: currentTrack.uri,
      candidateDeviceIds: playbackTarget.playableDeviceIds,
    });
    spotifyResult = firstTry.spotifyResult;

    if (!spotifyResult.ok && spotifyResult.reason === "no-active-device") {
      playbackTarget = await resolveHostPlaybackTarget(
        room,
        req.user?.sub,
        playbackTarget?.deviceId || parsed.data.deviceId,
      );

      const retry = await playSpotifyTrackOnTargets({
        accessToken: playbackTarget.accessToken,
        trackUri: currentTrack.uri,
        candidateDeviceIds: playbackTarget.playableDeviceIds,
      });
      spotifyResult = retry.spotifyResult;

      if (retry.usedDeviceId && retry.usedDeviceId !== room.hostSpotifyDeviceId) {
        setHostPlaybackDevice({
          roomId: room.id,
          actorUserId: room.hostUserId || req.user?.sub,
          deviceId: retry.usedDeviceId,
        });
      }
    } else if (firstTry.usedDeviceId && firstTry.usedDeviceId !== room.hostSpotifyDeviceId) {
      setHostPlaybackDevice({
        roomId: room.id,
        actorUserId: room.hostUserId || req.user?.sub,
        deviceId: firstTry.usedDeviceId,
      });
    }

    if (
      !spotifyResult.ok &&
      (spotifyResult.reason === "spotify-auth-expired" ||
        spotifyResult.reason === "host-token-missing" ||
        spotifyResult.reason === "missing-playback-input")
    ) {
      const refreshed = await retryPlaybackAfterHostTokenRefresh(
        room,
        req.user?.sub,
        playbackTarget?.deviceId || parsed.data.deviceId,
        currentTrack.uri,
      );

      if (refreshed) {
        playbackTarget = refreshed.playbackTarget;
        spotifyResult = refreshed.spotifyResult;

        if (refreshed.usedDeviceId && refreshed.usedDeviceId !== room.hostSpotifyDeviceId) {
          setHostPlaybackDevice({
            roomId: room.id,
            actorUserId: room.hostUserId || req.user?.sub,
            deviceId: refreshed.usedDeviceId,
          });
        }
      }
    }

    if (!spotifyResult.ok && spotifyResult.reason === "track-unplayable") {
      const alternates = collectPlayableQueueTracks(room, currentTrack.id).slice(1, 8);

      for (const alternate of alternates) {
        const switched = setPlaybackState({
          roomId: req.params.roomId,
          actorName,
          isPlaying: true,
          trackId: alternate.id,
        });

        if (!switched) {
          continue;
        }

        room = switched;
        currentTrack = toPublicRoom(room).playback.currentTrack || alternate;
        playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub, playbackTarget.deviceId);

        const retryAlternate = await playSpotifyTrackOnTargets({
          accessToken: playbackTarget.accessToken,
          trackUri: currentTrack.uri,
          candidateDeviceIds: playbackTarget.playableDeviceIds,
        });

        spotifyResult = retryAlternate.spotifyResult;
        if (retryAlternate.usedDeviceId && retryAlternate.usedDeviceId !== room.hostSpotifyDeviceId) {
          setHostPlaybackDevice({
            roomId: room.id,
            actorUserId: room.hostUserId || req.user?.sub,
            deviceId: retryAlternate.usedDeviceId,
          });
        }

        if (spotifyResult.ok) {
          break;
        }
      }
    }
  }

  emitRoomState(req, room, "playback-play");
  const normalizedSpotifyResult = normalizePlaybackResult({
    spotifyResult,
    playbackTarget,
    room,
    currentTrack,
  });
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(room),
    spotify: {
      ...normalizedSpotifyResult,
      deviceId: playbackTarget?.deviceId || "",
      availableDeviceCount: playbackTarget?.availableDeviceCount || 0,
      hasActiveDevice: Boolean(playbackTarget?.hasActiveDevice),
    },
  });
});

router.post("/:roomId/pause", async (req, res) => {
  const actorName = req.user?.displayName || "listener";
  const room = setPlaybackState({
    roomId: req.params.roomId,
    actorName,
    isPlaying: false,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub);
  const spotifyResult = await callSpotifyPlayback(playbackTarget, "pause", "PUT");
  emitRoomState(req, room, "playback-pause");

  return res.status(200).json({
    ok: true,
    room: toPublicRoom(room),
    spotify: {
      ...spotifyResult,
      deviceId: playbackTarget?.deviceId || "",
      availableDeviceCount: playbackTarget?.availableDeviceCount || 0,
      hasActiveDevice: Boolean(playbackTarget?.hasActiveDevice),
    },
  });
});

router.post("/:roomId/next", async (req, res) => {
  const actorName = req.user?.displayName || "listener";
  let room = advanceToNextTrack({
    roomId: req.params.roomId,
    actorName,
    autoPlay: true,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  let currentTrack = toPublicRoom(room).playback.currentTrack;
  let spotifyResult = { ok: false, skipped: true, reason: "track-missing" };
  let playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub);

  if (playbackTarget.deviceId && playbackTarget.deviceId !== room.hostSpotifyDeviceId) {
    setHostPlaybackDevice({
      roomId: room.id,
      actorUserId: room.hostUserId || req.user?.sub,
      deviceId: playbackTarget.deviceId,
    });
  }

  if (currentTrack?.uri) {
    const firstTry = await playSpotifyTrackOnTargets({
      accessToken: playbackTarget.accessToken,
      trackUri: currentTrack.uri,
      candidateDeviceIds: playbackTarget.playableDeviceIds,
    });
    spotifyResult = firstTry.spotifyResult;

    if (!spotifyResult.ok && spotifyResult.reason === "no-active-device") {
      playbackTarget = await resolveHostPlaybackTarget(
        room,
        req.user?.sub,
        playbackTarget?.deviceId,
      );

      const retry = await playSpotifyTrackOnTargets({
        accessToken: playbackTarget.accessToken,
        trackUri: currentTrack.uri,
        candidateDeviceIds: playbackTarget.playableDeviceIds,
      });
      spotifyResult = retry.spotifyResult;

      if (retry.usedDeviceId && retry.usedDeviceId !== room.hostSpotifyDeviceId) {
        setHostPlaybackDevice({
          roomId: room.id,
          actorUserId: room.hostUserId || req.user?.sub,
          deviceId: retry.usedDeviceId,
        });
      }
    } else if (firstTry.usedDeviceId && firstTry.usedDeviceId !== room.hostSpotifyDeviceId) {
      setHostPlaybackDevice({
        roomId: room.id,
        actorUserId: room.hostUserId || req.user?.sub,
        deviceId: firstTry.usedDeviceId,
      });
    }

    if (
      !spotifyResult.ok &&
      (spotifyResult.reason === "spotify-auth-expired" ||
        spotifyResult.reason === "host-token-missing" ||
        spotifyResult.reason === "missing-playback-input")
    ) {
      const refreshed = await retryPlaybackAfterHostTokenRefresh(
        room,
        req.user?.sub,
        playbackTarget?.deviceId,
        currentTrack.uri,
      );

      if (refreshed) {
        playbackTarget = refreshed.playbackTarget;
        spotifyResult = refreshed.spotifyResult;

        if (refreshed.usedDeviceId && refreshed.usedDeviceId !== room.hostSpotifyDeviceId) {
          setHostPlaybackDevice({
            roomId: room.id,
            actorUserId: room.hostUserId || req.user?.sub,
            deviceId: refreshed.usedDeviceId,
          });
        }
      }
    }

    if (!spotifyResult.ok && spotifyResult.reason === "track-unplayable") {
      const alternates = collectPlayableQueueTracks(room, currentTrack.id).slice(1, 8);

      for (const alternate of alternates) {
        const switched = setPlaybackState({
          roomId: req.params.roomId,
          actorName,
          isPlaying: true,
          trackId: alternate.id,
        });

        if (!switched) {
          continue;
        }

        room = switched;
        currentTrack = toPublicRoom(room).playback.currentTrack || alternate;
        playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub, playbackTarget.deviceId);

        const retryAlternate = await playSpotifyTrackOnTargets({
          accessToken: playbackTarget.accessToken,
          trackUri: currentTrack.uri,
          candidateDeviceIds: playbackTarget.playableDeviceIds,
        });

        spotifyResult = retryAlternate.spotifyResult;
        if (retryAlternate.usedDeviceId && retryAlternate.usedDeviceId !== room.hostSpotifyDeviceId) {
          setHostPlaybackDevice({
            roomId: room.id,
            actorUserId: room.hostUserId || req.user?.sub,
            deviceId: retryAlternate.usedDeviceId,
          });
        }

        if (spotifyResult.ok) {
          break;
        }
      }
    }
  }

  emitRoomState(req, room, "playback-next");
  const normalizedSpotifyResult = normalizePlaybackResult({
    spotifyResult,
    playbackTarget,
    room,
    currentTrack,
  });
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(room),
    spotify: {
      ...normalizedSpotifyResult,
      deviceId: playbackTarget?.deviceId || "",
      availableDeviceCount: playbackTarget?.availableDeviceCount || 0,
      hasActiveDevice: Boolean(playbackTarget?.hasActiveDevice),
    },
  });
});

router.post("/:roomId/volume", async (req, res) => {
  const parsed = volumeSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const actorName = req.user?.displayName || "listener";
  const room = setPlaybackState({
    roomId: req.params.roomId,
    actorName,
    volume: parsed.data.volume,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  const playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub);
  const spotifyResult = await callSpotifyPlayback(
    playbackTarget,
    `volume?volume_percent=${encodeURIComponent(String(room.playback.volume))}`,
    "PUT",
  );

  emitRoomState(req, room, "playback-volume");
  return res.status(200).json({
    ok: true,
    room: toPublicRoom(room),
    spotify: {
      ...spotifyResult,
      deviceId: playbackTarget?.deviceId || "",
      availableDeviceCount: playbackTarget?.availableDeviceCount || 0,
      hasActiveDevice: Boolean(playbackTarget?.hasActiveDevice),
    },
  });
});

router.post("/:roomId/vote", async (req, res) => {
  const parsed = voteSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ ok: false, errors: parsed.error.flatten() });
  }

  const actorName = req.user?.displayName || "listener";
  let room = voteTrack({
    roomId: req.params.roomId,
    actorName,
    trackId: parsed.data.trackId,
    vote: parsed.data.vote,
  });

  if (!room) {
    return res.status(404).json({ ok: false, message: "Room not found" });
  }

  let autoSkipped = false;
  let autoAdvancedByDope = false;
  let spotify = null;
  const currentTrackId = room.playback.currentTrackId || room.queue[0]?.id || "";
  const currentTrack = room.queue.find((item) => item.id === currentTrackId) || null;
  const participantCount = Math.max(1, Number(room?.participants?.length || 1));
  const dropThreshold = -Math.max(2, Math.ceil(participantCount / 2));
  const dopeThreshold = Math.max(2, participantCount);
  const shouldAutoSkip = (
    parsed.data.vote === "drop"
    && parsed.data.trackId === currentTrackId
    && Number(currentTrack?.voteScore || 0) <= dropThreshold
  );
  const shouldAutoAdvanceOnDope = (
    parsed.data.vote === "dope"
    && parsed.data.trackId === currentTrackId
    && participantCount >= 2
    && Number(currentTrack?.voteScore || 0) >= dopeThreshold
  );

  if (shouldAutoSkip || shouldAutoAdvanceOnDope) {
    try {
      const playbackTarget = await resolveHostPlaybackTarget(room, req.user?.sub);
      await callSpotifyPlayback(playbackTarget, "pause", "PUT");
      await waitMs(220);
    } catch {
      // Transition hint only; playback sync continues below.
    }

    const nextRoom = advanceToNextTrack({
      roomId: req.params.roomId,
      actorName,
      autoPlay: true,
    });

    if (nextRoom) {
      room = nextRoom;
      autoSkipped = shouldAutoSkip;
      autoAdvancedByDope = shouldAutoAdvanceOnDope;

      const synced = await syncRoomCurrentTrackToSpotify(room, req.user?.sub);
      spotify = {
        ...normalizePlaybackResult({
          spotifyResult: synced.spotifyResult,
          playbackTarget: synced.playbackTarget,
          room,
          currentTrack: synced.currentTrack,
        }),
        deviceId: synced.playbackTarget?.deviceId || "",
        availableDeviceCount: synced.playbackTarget?.availableDeviceCount || 0,
        hasActiveDevice: Boolean(synced.playbackTarget?.hasActiveDevice),
      };
    }
  }

  emitRoomState(
    req,
    room,
    (autoSkipped || autoAdvancedByDope) ? "track-vote-auto-transition" : "track-vote",
  );

  return res.status(200).json({
    ok: true,
    room: toPublicRoom(room),
    autoSkipped,
    autoAdvancedByDope,
    dropThreshold,
    dopeThreshold,
    ...(spotify ? { spotify } : {}),
  });
});

export default router;
