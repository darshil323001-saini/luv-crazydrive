export type GamePhase = 'menu' | 'starting' | 'playing' | 'paused' | 'gameover';

export type CameraMode = 'chase' | 'cockpit';

export type DifficultyLevel = 'easy' | 'normal' | 'hard';

export type SpeakerId =
  | 'luv'
  | 'male_passenger'
  | 'female_passenger'
  | 'male_pedestrian'
  | 'female_announcer'
  | 'male_commentator';

export type VoiceEventKey =
  | 'start'
  | 'commentary_0'
  | 'driving_2'
  | 'driving_3'
  | 'driving_5'
  | 'collision'
  | 'collision_cyclist'
  | 'diamond_1'
  | 'gameover';

export interface SpeakerProfile {
  id: SpeakerId;
  name: string;
  gender: 'male' | 'female';
  description: string;
  pitch: number;
  rate: number;
  preferredVoiceURI?: string;
}

export interface DialogueEntry {
  key: VoiceEventKey;
  label: string;
  speaker: SpeakerId;
  text: string;
  romanized: string;
  pitch: number;
  rate: number;
  /** Optional URL to a pre-recorded Hindi voice clip (.mp3/.wav/.ogg). Falls back to Web Speech Synthesis when omitted. */
  audioUrl?: string;
}

export interface BundiLandmark {
  id: string;
  index: number;
  nameHi: string;
  nameRoman: string;
  triggerDistanceMeters: number;
  announcerSpeaker: 'female_announcer' | 'male_commentator';
}

export interface AudioSettings {
  muted: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
}

export interface ActiveDialogueInfo {
  text: string;
  romanized: string;
  key: VoiceEventKey | 'location';
  speakerId: SpeakerId;
  speakerName: string;
}

export interface LocationNotification {
  landmarkName: string;
  region: string;
  id: string;
  timestamp: number;
}

export interface FloatingScoreNotice {
  id: number;
  text: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  cameraMode: CameraMode;
  difficulty: DifficultyLevel;
  speedKmh: number;
  distanceMeters: number;
  score: number;
  bestScore: number;
  health: number;
  maxHealth: number;
  coins: number;
  diamonds: number;
  combo: number;
  boostActive: boolean;
  damageFlash: number;
  topSpeedKmh: number;
  currentLocation: string;
  discoveredLocations: string[];
  locationNotification: LocationNotification | null;
  floatingScoreNotice: FloatingScoreNotice | null;
  activeDialogue: ActiveDialogueInfo | null;
}

export interface ControlState {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
}
