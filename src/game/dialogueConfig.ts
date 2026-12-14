import {
  BundiLandmark,
  DialogueEntry,
  SpeakerId,
  SpeakerProfile,
  VoiceEventKey,
} from './types';

export const DEFAULT_SPEAKER_PROFILES: Record<SpeakerId, SpeakerProfile> = {
  luv: {
    id: 'luv',
    name: 'LUV',
    gender: 'male',
    description: 'Young male driver — energetic, playful & confident',
    pitch: 1.06,
    rate: 1.04,
  },
  male_passenger: {
    id: 'male_passenger',
    name: 'Passenger Bhai',
    gender: 'male',
    description: 'Funny, loud & dramatic male passenger',
    pitch: 0.93,
    rate: 1.12,
  },
  female_passenger: {
    id: 'female_passenger',
    name: 'Co-Rider',
    gender: 'female',
    description: 'Natural female passenger — humorous & nervous',
    pitch: 1.22,
    rate: 1.05,
  },
  male_pedestrian: {
    id: 'male_pedestrian',
    name: 'Angry Cyclist',
    gender: 'male',
    description: 'Annoyed, loud & funny street pedestrian/cyclist',
    pitch: 0.86,
    rate: 1.14,
  },
  female_announcer: {
    id: 'female_announcer',
    name: 'Bundi Guide',
    gender: 'female',
    description: 'Cheerful, sweet & energetic female announcer',
    pitch: 1.25,
    rate: 1.02,
  },
  male_commentator: {
    id: 'male_commentator',
    name: 'Host',
    gender: 'male',
    description: 'Friendly, encouraging & expressive commentator',
    pitch: 1.0,
    rate: 0.98,
  },
};

export const DEFAULT_DIALOGUES: Record<VoiceEventKey, DialogueEntry> = {
  // === GAME START ===
  start: {
    key: 'start',
    label: 'Race Start',
    speaker: 'female_announcer',
    text: 'LUV, सीट बेल्ट लगा लो!',
    romanized: 'LUV, seatbelt laga lo!',
    pitch: 1.2,
    rate: 1.01,
  },

  // === NORMAL DRIVING ===
  commentary_0: {
    key: 'commentary_0',
    label: 'Cruising Line (LUV)',
    speaker: 'luv',
    text: 'मैं निकला और गाड़ी लेके!',
    romanized: 'Main nikla aur gaadi leke!',
    pitch: 1.08,
    rate: 1.04,
  },
  driving_2: {
    key: 'driving_2',
    label: 'Rajasthani Music Joke (LUV)',
    speaker: 'luv',
    text: 'अरे इस गाड़ी में राजस्थानी गाने क्यों नहीं चल रहे?',
    romanized: 'Arre is gaadi mein Rajasthani gaane kyon nahi chal rahe?',
    pitch: 1.04,
    rate: 1.02,
  },
  driving_3: {
    key: 'driving_3',
    label: 'LUV सैनी की गाड़ी (Passenger)',
    speaker: 'male_passenger',
    text: 'जल्दी वहाँ से हटो, LUV सैनी की गाड़ी आ रही है!',
    romanized: 'Jaldi wahan se hato, LUV Saini ki gaadi aa rahi hai!',
    pitch: 0.93,
    rate: 1.12,
  },
  driving_5: {
    key: 'driving_5',
    label: 'Nervous Co-Rider (Female)',
    speaker: 'female_passenger',
    text: 'अरे लव भाई थोड़ा धीरे चलाओ, मुझे डर लग रहा है!',
    romanized: 'Arre Luv bhai thoda dheere chalao, mujhe dar lag raha hai!',
    pitch: 1.22,
    rate: 1.05,
  },

  // === COLLISION REACTIONS ===
  collision: {
    key: 'collision',
    label: 'Collision Reaction (Passenger)',
    speaker: 'male_passenger',
    text: 'अरे LUV भाई, गाड़ी देखकर चलाओ ना! मारोगे क्या हमें?',
    romanized: 'Arre LUV bhai, gaadi dekhkar chalao na! Maaroge kya humein?',
    pitch: 0.95,
    rate: 1.12,
  },
  collision_cyclist: {
    key: 'collision_cyclist',
    label: 'Angry Cyclist Collision',
    speaker: 'male_pedestrian',
    text: 'अरे लव गाड़ी तोड़ेगा क्या? आराम से चला, साइकल तो पूरी तोड़ दी, अब क्या गाड़ी भी तोड़ेगा क्या? ध्यान से चला!',
    romanized: 'Arre Luv gaadi todega kya? Aaram se chala, cycle toh poori tod di, ab kya gaadi bhi todega kya? Dhyaan se chala!',
    pitch: 0.86,
    rate: 1.14,
  },

  // === DIAMOND COLLECTION ===
  diamond_1: {
    key: 'diamond_1',
    label: 'Diamond Praise (Male)',
    speaker: 'male_commentator',
    text: 'अरे लव भाई तुम तो बहुत अच्छा खेल रहे हो!',
    romanized: 'Arre Luv bhai tum toh bahut accha khel rahe ho!',
    pitch: 1.0,
    rate: 1.0,
  },

  // === GAME OVER ===
  gameover: {
    key: 'gameover',
    label: 'Game Over',
    speaker: 'luv',
    text: 'अरे मैं तो हार गया! अब मैं आपका कोई काम नहीं करूँगा, किसी का भी!',
    romanized: 'Arre main toh haar gaya! Ab main aapka koi kaam nahi karunga, kisi ka bhi!',
    pitch: 0.92,
    rate: 0.96,
  },
};

export const NORMAL_DRIVING_KEYS: VoiceEventKey[] = [
  'commentary_0',
  'driving_2',
  'driving_3',
  'driving_5',
];

export const COLLISION_KEYS: VoiceEventKey[] = ['collision', 'collision_cyclist'];

export const DIAMOND_KEYS: VoiceEventKey[] = ['diamond_1'];

export const BUNDI_LANDMARKS: BundiLandmark[] = [
  {
    id: 'nagpas_ganesh',
    index: 1,
    nameHi: 'नागपास के गणेश जी',
    nameRoman: 'Nagpas ke Ganesh Ji',
    triggerDistanceMeters: 1200,
    announcerSpeaker: 'female_announcer',
  },
  {
    id: 'dhai_din_ka_jobda',
    index: 2,
    nameHi: 'ढाई दिन का जोबड़ा',
    nameRoman: 'Dhai Din Ka Jhopda',
    triggerDistanceMeters: 2400,
    announcerSpeaker: 'male_commentator',
  },
  {
    id: 'nawal_sagar_park',
    index: 3,
    nameHi: 'नवल सागर पार्क',
    nameRoman: 'Nawal Sagar Park',
    triggerDistanceMeters: 3600,
    announcerSpeaker: 'female_announcer',
  },
  {
    id: 'chaukan_gate',
    index: 4,
    nameHi: 'चौकान गेट',
    nameRoman: 'Chaukan Gate',
    triggerDistanceMeters: 4800,
    announcerSpeaker: 'male_commentator',
  },
  {
    id: 'bypass',
    index: 5,
    nameHi: 'बायपास',
    nameRoman: 'Bundi Bypass',
    triggerDistanceMeters: 6000,
    announcerSpeaker: 'female_announcer',
  },
  {
    id: 'lady_landal_school',
    index: 6,
    nameHi: 'लेडी लैंडल स्कूल',
    nameRoman: 'Lady Landal School',
    triggerDistanceMeters: 7200,
    announcerSpeaker: 'male_commentator',
  },
  {
    id: 'chhotu_lal_kachori',
    index: 7,
    nameHi: 'छोटू लाल कचोरी वाला',
    nameRoman: 'Chhotu Lal Kachori Wala',
    triggerDistanceMeters: 8400,
    announcerSpeaker: 'female_announcer',
  },
  {
    id: 'malan_masi_balaji',
    index: 8,
    nameHi: 'मालन मासी बालाजी',
    nameRoman: 'Malan Masi Balaji',
    triggerDistanceMeters: 9600,
    announcerSpeaker: 'male_commentator',
  },
  {
    id: 'chittod_road_bade_papa_ka_ghar',
    index: 9,
    nameHi: 'चित्तौड़ रोड बड़े पापा का घर',
    nameRoman: 'Chittod Road Bade Papa ka Ghar',
    triggerDistanceMeters: 10800,
    announcerSpeaker: 'female_announcer',
  },
];

const DIALOGUE_STORAGE_KEY = 'luv_crazy_drive_dialogues_v4';
const SPEAKER_STORAGE_KEY = 'luv_crazy_drive_speakers_v2';

export function loadDialogueConfig(): Record<VoiceEventKey, DialogueEntry> {
  try {
    const raw = localStorage.getItem(DIALOGUE_STORAGE_KEY);
    if (!raw) return cloneDialogues(DEFAULT_DIALOGUES);
    const parsed = JSON.parse(raw) as Partial<Record<VoiceEventKey, Partial<DialogueEntry>>>;
    const merged = cloneDialogues(DEFAULT_DIALOGUES);
    (Object.keys(merged) as VoiceEventKey[]).forEach((key) => {
      if (parsed[key]) {
        merged[key] = { ...merged[key], ...parsed[key] };
      }
    });
    // Ensure SAINI correction is always applied
    if (merged.driving_3.text.includes('सेना')) {
      merged.driving_3.text = merged.driving_3.text.replace(/सेना/g, 'सैनी');
    }
    return merged;
  } catch {
    return cloneDialogues(DEFAULT_DIALOGUES);
  }
}

export function saveDialogueConfig(config: Record<VoiceEventKey, DialogueEntry>): void {
  try {
    localStorage.setItem(DIALOGUE_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSpeakerProfiles(): Record<SpeakerId, SpeakerProfile> {
  try {
    const raw = localStorage.getItem(SPEAKER_STORAGE_KEY);
    if (!raw) return cloneSpeakers(DEFAULT_SPEAKER_PROFILES);
    const parsed = JSON.parse(raw) as Partial<Record<SpeakerId, Partial<SpeakerProfile>>>;
    const merged = cloneSpeakers(DEFAULT_SPEAKER_PROFILES);
    (Object.keys(merged) as SpeakerId[]).forEach((id) => {
      if (parsed[id]) {
        merged[id] = { ...merged[id], ...parsed[id] };
      }
    });
    return merged;
  } catch {
    return cloneSpeakers(DEFAULT_SPEAKER_PROFILES);
  }
}

export function saveSpeakerProfiles(profiles: Record<SpeakerId, SpeakerProfile>): void {
  try {
    localStorage.setItem(SPEAKER_STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore
  }
}

function cloneDialogues(
  src: Record<VoiceEventKey, DialogueEntry>
): Record<VoiceEventKey, DialogueEntry> {
  const out = {} as Record<VoiceEventKey, DialogueEntry>;
  (Object.keys(src) as VoiceEventKey[]).forEach((k) => {
    out[k] = { ...src[k] };
  });
  return out;
}

function cloneSpeakers(
  src: Record<SpeakerId, SpeakerProfile>
): Record<SpeakerId, SpeakerProfile> {
  const out = {} as Record<SpeakerId, SpeakerProfile>;
  (Object.keys(src) as SpeakerId[]).forEach((k) => {
    out[k] = { ...src[k] };
  });
  return out;
}
