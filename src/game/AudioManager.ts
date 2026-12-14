import {
  ActiveDialogueInfo,
  AudioSettings,
  DialogueEntry,
  SpeakerId,
  SpeakerProfile,
  VoiceEventKey,
} from './types';
import { loadDialogueConfig, loadSpeakerProfiles } from './dialogueConfig';

const SETTINGS_STORAGE_KEY = 'luv_crazy_drive_audio_v1';
const SINGLE_VOICE_MODE_KEY = 'luv_crazy_drive_single_voice_mode_v1';
const UNIFIED_VOICE_STORAGE_KEY = 'luv_crazy_drive_unified_voice_v1';

// Numeric priority levels matching exact requirement order:
// 5 = Game Start / Game Over (Critical)
// 4 = Collision Reactions
// 3 = Diamond Collection Dialogues
// 2 = Location Discovery Announcements
// 1 = Normal Driving Commentary
export type VoicePriorityLevel = 1 | 2 | 3 | 4 | 5;

interface QueuedVoiceItem {
  key: VoiceEventKey | 'location';
  speaker: SpeakerId;
  text: string;
  romanized: string;
  pitch: number;
  rate: number;
  audioUrl?: string;
  priority: VoicePriorityLevel;
  onComplete?: () => void;
}

interface GeminiSpeakerVoice {
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  style: string;
}

const GEMINI_SPEAKER_VOICES: Record<SpeakerId, GeminiSpeakerVoice> = {
  luv: {
    voiceName: 'Puck',
    style: 'Young energetic Indian male driver, playful and confident',
  },
  male_passenger: {
    voiceName: 'Charon',
    style: 'Funny, loud and dramatic Indian male passenger',
  },
  female_passenger: {
    voiceName: 'Kore',
    style: 'Natural expressive Indian female passenger, slightly nervous and funny',
  },
  male_pedestrian: {
    voiceName: 'Charon',
    style: 'Annoyed, loud and comedic Indian street cyclist shouting',
  },
  female_announcer: {
    voiceName: 'Zephyr',
    style: 'Cheerful, sweet and energetic Indian female announcer',
  },
  male_commentator: {
    voiceName: 'Fenrir',
    style: 'Friendly, encouraging and warm Indian male commentator',
  },
};

export type VoiceDisplayListener = (dialogue: ActiveDialogueInfo | null) => void;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;

  // Continuous engine nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Background music sequencer
  private musicTimerId: number | null = null;
  private musicPlaying = false;
  private musicStep = 0;
  private nextNoteTime = 0;

  // Multi-speaker Voice Queue Manager
  private dialogues: Record<VoiceEventKey, DialogueEntry>;
  private speakers: Record<SpeakerId, SpeakerProfile>;
  private voiceQueue: QueuedVoiceItem[] = [];
  private currentPriority: VoicePriorityLevel = 1;
  private currentKey: VoiceEventKey | 'location' | null = null;
  private isSpeaking = false;
  private playbackGen = 0;
  private activeAudioElement: HTMLAudioElement | null = null;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private speakDelayTimer: number | null = null;
  private queueNextTimer: number | null = null;
  private speechKeepAliveTimer: number | null = null;
  private speechFallbackTimer: number | null = null;
  private subtitleClearTimer: number | null = null;
  private onVoiceDisplay: VoiceDisplayListener | null = null;

  // Gemini TTS cache (client blob URLs) + availability flag
  private ttsBlobCache = new Map<string, string>();
  private ttsInflight = new Map<string, Promise<string | null>>();
  private serverTtsAvailable = true;
  private preloadStarted = false;

  private availableVoices: SpeechSynthesisVoice[] = [];
  private singleVoiceMode = false;
  private unifiedVoice: SpeechSynthesisVoice | null = null;
  private unifiedVoiceURI = '';
  private assignedSpeakerVoices: Partial<Record<SpeakerId, SpeechSynthesisVoice>> = {};
  private lastPlayedTimestamps: Map<string, number> = new Map();

  private settings: AudioSettings;
  private lastSteerSfxTime = 0;

  constructor() {
    this.dialogues = loadDialogueConfig();
    this.speakers = loadSpeakerProfiles();
    this.settings = this.loadSettings();
    try {
      this.singleVoiceMode = localStorage.getItem(SINGLE_VOICE_MODE_KEY) === 'true';
      this.unifiedVoiceURI = localStorage.getItem(UNIFIED_VOICE_STORAGE_KEY) || '';
    } catch {
      this.singleVoiceMode = false;
      this.unifiedVoiceURI = '';
    }
    this.initSpeechVoices();
    void this.preloadCoreDialogues();
  }

  private loadSettings(): AudioSettings {
    const defaults: AudioSettings = {
      muted: false,
      masterVolume: 0.85,
      musicVolume: 0.5,
      sfxVolume: 0.8,
      voiceVolume: 1.0,
    };
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return defaults;
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return defaults;
    }
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public updateSettings(partial: Partial<AudioSettings>): AudioSettings {
    this.settings = { ...this.settings, ...partial };
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
    this.applyVolumes();
    if (this.settings.muted && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.settings.muted && this.activeAudioElement) {
      this.activeAudioElement.volume = 0;
    } else if (this.activeAudioElement) {
      this.activeAudioElement.volume = this.getEffectiveVoiceVolume();
    }
    return this.getSettings();
  }

  public toggleMute(): AudioSettings {
    return this.updateSettings({ muted: !this.settings.muted });
  }

  public setVoiceDisplayListener(listener: VoiceDisplayListener | null): void {
    this.onVoiceDisplay = listener;
  }

  public isVoiceBusy(): boolean {
    return this.isSpeaking || this.voiceQueue.length > 0;
  }

  public reloadDialogues(): void {
    this.dialogues = loadDialogueConfig();
    this.speakers = loadSpeakerProfiles();
    this.assignDistinctVoices();
  }

  public getDialogues(): Record<VoiceEventKey, DialogueEntry> {
    return this.dialogues;
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.availableVoices;
  }

  public getSingleVoiceMode(): boolean {
    return this.singleVoiceMode;
  }

  public setSingleVoiceMode(enabled: boolean): void {
    this.singleVoiceMode = enabled;
    try {
      localStorage.setItem(SINGLE_VOICE_MODE_KEY, String(enabled));
    } catch {
      // ignore
    }
    this.assignDistinctVoices();
  }

  public getUnifiedVoiceURI(): string {
    return this.unifiedVoiceURI;
  }

  public setUnifiedVoiceURI(voiceURI: string): void {
    this.unifiedVoiceURI = voiceURI;
    try {
      if (voiceURI) {
        localStorage.setItem(UNIFIED_VOICE_STORAGE_KEY, voiceURI);
      } else {
        localStorage.removeItem(UNIFIED_VOICE_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
    this.assignDistinctVoices();
  }

  public getAssignedVoiceLabel(speakerId?: SpeakerId): string {
    if (this.singleVoiceMode) {
      const v = this.unifiedVoice;
      return v ? `${v.name} (${v.lang})` : 'Gemini Hindi HD + Auto Fallback';
    }
    const v = speakerId ? this.assignedSpeakerVoices[speakerId] : this.unifiedVoice;
    return v ? `${v.name} (${v.lang})` : 'Gemini Hindi HD + Auto Fallback';
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.setupEngineNodes();
      this.applyVolumes();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.initSpeechVoices();
    void this.preloadCoreDialogues();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.voiceGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.03);
    this.voiceGain.gain.setTargetAtTime(this.settings.voiceVolume, now, 0.03);
  }

  private setupEngineNodes(): void {
    if (!this.ctx || !this.sfxGain) return;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 260;
    this.engineFilter.Q.value = 4.5;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 55;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 110;

    this.engineSub = this.ctx.createOscillator();
    this.engineSub.type = 'sine';
    this.engineSub.frequency.value = 36;

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.5;
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.7;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(osc2Gain);
    osc2Gain.connect(this.engineFilter);
    this.engineSub.connect(subGain);
    subGain.connect(this.engineFilter);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc1.start();
    this.engineOsc2.start();
    this.engineSub.start();
  }

  public setEngineState(active: boolean, speedRatio: number, boosting: boolean): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineSub || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const clamped = Math.max(0, Math.min(1.4, speedRatio));
    const baseFreq = 52 + clamped * 115 + (boosting ? 38 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.05);
    this.engineSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(
      280 + clamped * 1100 + (boosting ? 600 : 0),
      now,
      0.06
    );
    this.engineGain.gain.setTargetAtTime(0.08 + clamped * 0.05, now, 0.06);
  }

  public startMusic(): void {
    this.unlock();
    if (this.musicPlaying || !this.ctx) return;
    this.musicPlaying = true;
    this.musicStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05;

    const scheduleAhead = () => {
      if (!this.musicPlaying || !this.ctx) return;
      while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
        this.scheduleMusicStep(this.musicStep, this.nextNoteTime);
        this.musicStep = (this.musicStep + 1) % 16;
        this.nextNoteTime += 0.115;
      }
      this.musicTimerId = window.setTimeout(scheduleAhead, 40);
    };
    scheduleAhead();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimerId !== null) {
      clearTimeout(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private scheduleMusicStep(step: number, time: number): void {
    if (!this.ctx || !this.musicGain || this.settings.muted) return;

    // 1. Punchy Kick + Sub-Thump on beats 0, 4, 8, 12
    if (step % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(36, time + 0.14);
      gain.gain.setValueAtTime(0.38, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.17);
    }

    if (step % 2 === 1) {
      this.playNoisePulse(time, 0.035, 6500, 0.05, this.musicGain);
    }

    // 2. Deep Sub-Bass Groove (warm low-end sine wave) + Resonant Synth Bassline
    const bassNotes = [55.0, 55.0, 65.41, 55.0, 73.42, 73.42, 82.41, 49.0];
    const subFreq = bassNotes[Math.floor(step / 2) % bassNotes.length];
    const midFreq = step % 4 === 3 ? subFreq * 2 : subFreq * 1.5;

    if (step % 2 === 0) {
      // Sustained sub-bass body
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(subFreq, time);
      subGain.gain.setValueAtTime(0.28, time);
      subGain.gain.exponentialRampToValueAtTime(0.001, time + 0.21);
      subOsc.connect(subGain);
      subGain.connect(this.musicGain);
      subOsc.start(time);
      subOsc.stop(time + 0.22);
    }

    if (step % 2 === 0 || step % 4 === 3) {
      // Driving cyberpunk resonant mid-bass
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(step % 4 === 3 ? midFreq : subFreq * 2, time);
      filter.type = 'lowpass';
      filter.Q.value = 3.5;
      filter.frequency.setValueAtTime(780, time);
      filter.frequency.exponentialRampToValueAtTime(190, time + 0.14);
      gain.gain.setValueAtTime(0.2, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.16);
    }

    // 3. Cyberpunk Synth Arpeggio
    const arpScale = [293.66, 349.23, 440.0, 523.25, 587.33, 440.0, 349.23, 523.25];
    if (step % 2 === 0) {
      const freq = arpScale[(step / 2) % arpScale.length];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0.045, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.15);
    }
  }

  private playNoisePulse(
    time: number,
    duration: number,
    cutoff: number,
    volume: number,
    dest: AudioNode
  ): void {
    if (!this.ctx) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = cutoff;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(time);
  }

  public playTireSwerve(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = performance.now();
    if (now - this.lastSteerSfxTime < 220) return;
    this.lastSteerSfxTime = now;

    const t = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.14);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(1600, t + 0.12);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.085, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
  }

  public playEngineRev(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(65, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.35);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.7);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.exponentialRampToValueAtTime(1800, t + 0.35);

    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.72);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.75);
  }

  public playCoinPickup(combo: number): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const base = 587.33 + Math.min(combo, 10) * 45;

    [base, base * 1.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.045);
      gain.gain.setValueAtTime(0.18, t + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.17);
    });
  }

  public playDiamondCelebration(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      const start = t + i * 0.045;
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.02, start + 0.25);
      gain.gain.setValueAtTime(0.17, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playLocationUnlock(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const start = t + i * 0.05;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }

  public playRepairPickup(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.05);
      gain.gain.setValueAtTime(0.16, t + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.19);
    });
  }

  public playCollision(isCyclist = false): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.32);
    gain.gain.setValueAtTime(0.38, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.35);

    this.playNoisePulse(t, 0.24, 1100, 0.25, this.sfxGain);

    if (isCyclist) {
      [1480, 1480].forEach((freq, i) => {
        if (!this.ctx || !this.sfxGain) return;
        const bell = this.ctx.createOscillator();
        const bellGain = this.ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(freq, t + i * 0.09);
        bellGain.gain.setValueAtTime(0.16, t + i * 0.09);
        bellGain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.12);
        bell.connect(bellGain);
        bellGain.connect(this.sfxGain);
        bell.start(t + i * 0.09);
        bell.stop(t + i * 0.09 + 0.13);
      });
    } else {
      const horn = this.ctx.createOscillator();
      const hornGain = this.ctx.createGain();
      horn.type = 'square';
      horn.frequency.setValueAtTime(420, t + 0.04);
      horn.frequency.linearRampToValueAtTime(310, t + 0.18);
      hornGain.gain.setValueAtTime(0.1, t + 0.04);
      hornGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      horn.connect(hornGain);
      hornGain.connect(this.sfxGain);
      horn.start(t + 0.04);
      horn.stop(t + 0.23);
    }
  }

  public playGameOverSfx(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + i * 0.16);
      if (i === notes.length - 1) {
        osc.frequency.linearRampToValueAtTime(freq * 0.72, t + i * 0.16 + 0.45);
      }
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      gain.gain.setValueAtTime(0.18, t + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.16 + 0.48);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + i * 0.16);
      osc.stop(t + i * 0.16 + 0.5);
    });
  }

  private playSpeakerCue(speaker: SpeakerId): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (this.singleVoiceMode) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(1380, t + 0.045);
    } else {
      const cueMap: Record<SpeakerId, { f1: number; f2: number; type: OscillatorType }> = {
        luv: { f1: 920, f2: 1380, type: 'sine' },
        male_passenger: { f1: 520, f2: 780, type: 'triangle' },
        female_passenger: { f1: 1240, f2: 1620, type: 'sine' },
        male_pedestrian: { f1: 420, f2: 640, type: 'square' },
        female_announcer: { f1: 1050, f2: 1580, type: 'triangle' },
        male_commentator: { f1: 680, f2: 1020, type: 'sine' },
      };
      const cfg = cueMap[speaker];
      osc.type = cfg.type;
      osc.frequency.setValueAtTime(cfg.f1, t);
      osc.frequency.exponentialRampToValueAtTime(cfg.f2, t + 0.045);
    }

    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  // ==================== GEMINI HINDI TTS + BROWSER FALLBACK ====================

  private normalizeHindiPronunciation(text: string): string {
    // Ensure TTS engines pronounce "LUV" smoothly as Hindi "लव" instead of spelling L-U-V
    return text.replace(/\bLUV\b/gi, 'लव');
  }

  private getTtsCacheKey(text: string, speaker: SpeakerId): string {
    const cfg = this.singleVoiceMode
      ? GEMINI_SPEAKER_VOICES.luv
      : GEMINI_SPEAKER_VOICES[speaker];
    return `${cfg.voiceName}::${text}`;
  }

  private async fetchGeminiTtsUrl(
    text: string,
    speaker: SpeakerId,
    timeoutMs = 3800
  ): Promise<string | null> {
    if (!this.serverTtsAvailable) return null;

    const spokenText = this.normalizeHindiPronunciation(text);
    const cacheKey = this.getTtsCacheKey(spokenText, speaker);
    const existing = this.ttsBlobCache.get(cacheKey);
    if (existing) return existing;

    const inflight = this.ttsInflight.get(cacheKey);
    if (inflight) {
      return Promise.race([
        inflight,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
      ]);
    }

    const cfg = this.singleVoiceMode
      ? GEMINI_SPEAKER_VOICES.luv
      : GEMINI_SPEAKER_VOICES[speaker];

    const task = (async (): Promise<string | null> => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: spokenText,
            voiceName: cfg.voiceName,
            style: cfg.style,
          }),
          signal: controller.signal,
        });
        if (res.status === 503 || res.status === 429) {
          this.serverTtsAvailable = false;
          return null;
        }
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob || blob.size < 100) return null;
        const url = URL.createObjectURL(blob);
        this.ttsBlobCache.set(cacheKey, url);
        return url;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
        this.ttsInflight.delete(cacheKey);
      }
    })();

    this.ttsInflight.set(cacheKey, task);

    return Promise.race([
      task,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
    ]);
  }

  private async preloadCoreDialogues(): Promise<void> {
    if (this.preloadStarted || !this.serverTtsAvailable) return;
    this.preloadStarted = true;

    // Warm only critical start & diamond lines on init so daily TTS quota isn't exhausted upfront
    const warmKeys: VoiceEventKey[] = ['start', 'diamond_1'];
    for (const k of warmKeys) {
      if (!this.serverTtsAvailable) break;
      const entry = this.dialogues[k];
      if (!entry || entry.audioUrl) continue;
      await this.fetchGeminiTtsUrl(entry.text, entry.speaker, 8000);
    }
  }

  // ==================== MULTIPLE HUMAN VOICE SYSTEM (FALLBACK) ====================

  private initSpeechVoices(): void {
    if (!('speechSynthesis' in window)) return;
    const updateVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return;
      this.availableVoices = voices;
      this.assignDistinctVoices();
    };
    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
  }

  private isHindiVoice(voice: SpeechSynthesisVoice): boolean {
    return voice.lang.toLowerCase().startsWith('hi') || /hindi|हिन्दी/i.test(voice.name);
  }

  private classifyGender(voice: SpeechSynthesisVoice): 'female' | 'male' | 'unknown' {
    const n = `${voice.name} ${voice.voiceURI}`.toLowerCase();
    if (
      /(female|woman|girl|swara|lekha|neerja|veena|heera|kalpana|samantha|victoria|karen|zira|aria|jenny|natasha|tessa|fiona|moira|sonia|libby|aditi|raveena)/i.test(
        n
      )
    ) {
      return 'female';
    }
    if (
      /(male|man|boy|madhur|prabhat|rishi|hemant|ravi|david|mark|daniel|george|ryan|guy|alex|fred|arjun)/i.test(
        n
      )
    ) {
      return 'male';
    }
    return 'unknown';
  }

  private assignDistinctVoices(): void {
    const voices = this.availableVoices;
    if (!voices.length) return;

    this.speakers = loadSpeakerProfiles();

    const hindiVoices = voices.filter((v) => this.isHindiVoice(v));
    const hindiMale = hindiVoices.filter((v) => this.classifyGender(v) === 'male');
    const hindiFemale = hindiVoices.filter((v) => this.classifyGender(v) === 'female');
    const indianEnglishMale = voices.filter(
      (v) => v.lang.toLowerCase() === 'en-in' && this.classifyGender(v) === 'male'
    );
    const indianEnglishFemale = voices.filter(
      (v) => v.lang.toLowerCase() === 'en-in' && this.classifyGender(v) === 'female'
    );
    const anyMale = voices.filter((v) => this.classifyGender(v) === 'male');
    const anyFemale = voices.filter((v) => this.classifyGender(v) === 'female');

    const customUnified = this.unifiedVoiceURI
      ? voices.find((v) => v.voiceURI === this.unifiedVoiceURI)
      : undefined;

    this.unifiedVoice =
      customUnified ||
      hindiMale[0] ||
      hindiVoices[0] ||
      indianEnglishMale[0] ||
      voices.find((v) => v.default) ||
      voices[0] ||
      null;

    if (this.singleVoiceMode) {
      const allIds: SpeakerId[] = [
        'luv',
        'male_passenger',
        'female_passenger',
        'male_pedestrian',
        'female_announcer',
        'male_commentator',
      ];
      allIds.forEach((id) => {
        if (this.unifiedVoice) {
          this.assignedSpeakerVoices[id] = this.unifiedVoice;
        }
      });
      return;
    }

    const dedupe = (arr: SpeechSynthesisVoice[]) => {
      const seen = new Set<string>();
      return arr.filter((v) => {
        if (seen.has(v.voiceURI)) return false;
        seen.add(v.voiceURI);
        return true;
      });
    };

    // CRITICAL FIX: If ANY Hindi voice exists in the browser, NEVER mix in English voices
    // (English voices skip Devanagari script and only read "LUV"!)
    const males =
      hindiVoices.length > 0
        ? dedupe([...hindiMale, ...hindiVoices])
        : dedupe([...indianEnglishMale, ...anyMale, ...voices]);

    const females =
      hindiVoices.length > 0
        ? dedupe([...hindiFemale, ...hindiVoices])
        : dedupe([...indianEnglishFemale, ...anyFemale, ...voices]);

    const maleIds: SpeakerId[] = [
      'luv',
      'male_passenger',
      'male_pedestrian',
      'male_commentator',
    ];
    const femaleIds: SpeakerId[] = ['female_passenger', 'female_announcer'];

    maleIds.forEach((id, idx) => {
      const customUri = this.speakers[id]?.preferredVoiceURI;
      const custom = customUri ? voices.find((v) => v.voiceURI === customUri) : undefined;
      this.assignedSpeakerVoices[id] = custom || males[idx % males.length];
    });

    femaleIds.forEach((id, idx) => {
      const customUri = this.speakers[id]?.preferredVoiceURI;
      const custom = customUri ? voices.find((v) => v.voiceURI === customUri) : undefined;
      this.assignedSpeakerVoices[id] = custom || females[idx % females.length];
    });
  }

  private getEffectiveVoiceVolume(): number {
    if (this.settings.muted) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.voiceVolume));
  }

  // ==================== SMART AUDIO PRIORITY QUEUE ====================

  public queueVoice(
    key: VoiceEventKey,
    priority: VoicePriorityLevel = 1,
    onComplete?: () => void
  ): void {
    this.dialogues = loadDialogueConfig();
    this.speakers = loadSpeakerProfiles();
    const entry = this.dialogues[key];
    if (!entry) {
      onComplete?.();
      return;
    }

    const now = performance.now();
    if (priority === 1) {
      const last = this.lastPlayedTimestamps.get(key) || 0;
      if (now - last < 11000) {
        onComplete?.();
        return;
      }
      if (this.isSpeaking || this.voiceQueue.length > 0) {
        onComplete?.();
        return;
      }
    }

    // Prevent duplicate diamond dialogue for the same collection event
    if (key === 'diamond_1') {
      const last = this.lastPlayedTimestamps.get(key) || 0;
      if (now - last < 1200 || this.currentKey === 'diamond_1') {
        onComplete?.();
        return;
      }
    }

    const speakerProfile = this.speakers[entry.speaker];
    const item: QueuedVoiceItem = {
      key: entry.key,
      speaker: entry.speaker,
      text: entry.text,
      romanized: entry.romanized,
      pitch: this.singleVoiceMode ? 1.02 : entry.pitch || speakerProfile.pitch,
      rate: this.singleVoiceMode ? 1.02 : entry.rate || speakerProfile.rate,
      audioUrl: entry.audioUrl,
      priority,
      onComplete,
    };

    this.enqueueWithPriority(item);
  }

  public queueLocationAnnouncement(
    landmarkNameHi: string,
    speaker: 'female_announcer' | 'male_commentator',
    landmarkNameRoman?: string,
    isLastLandmark = false
  ): void {
    this.speakers = loadSpeakerProfiles();
    const profile = this.speakers[speaker];
    const text = isLastLandmark
      ? `${landmarkNameHi}! अरे वाह यार, तुम तो बहुत अच्छा खेल रहे हो, कोटा पहुँच गए!`
      : speaker === 'female_announcer'
      ? `${landmarkNameHi}! अगला पड़ाव आ गया है, बूंदी राजस्थान!`
      : `${landmarkNameHi}! हम पहुँच चुके हैं ${landmarkNameHi}, बूंदी!`;

    const spokenRoman = landmarkNameRoman || landmarkNameHi;
    const romanized = isLastLandmark
      ? `${spokenRoman}! Arre waah yaar, tum toh bahut accha khel rahe ho, Kota pahunch gaye!`
      : speaker === 'female_announcer'
      ? `${spokenRoman}! Next stop reached in Bundi, Rajasthan!`
      : `${spokenRoman}! We have arrived at ${spokenRoman}, Bundi!`;

    const item: QueuedVoiceItem = {
      key: 'location',
      speaker,
      text,
      romanized,
      pitch: this.singleVoiceMode ? 1.02 : profile.pitch,
      rate: this.singleVoiceMode ? 1.02 : profile.rate,
      priority: 4,
    };

    this.enqueueWithPriority(item);
  }

  private enqueueWithPriority(item: QueuedVoiceItem): void {
    if (item.priority === 5) {
      // Critical Game Start / Game Over
      this.clearVoiceQueue();
      this.voiceQueue.push(item);
      void this.processVoiceQueue();
      return;
    }

    // Keep pending items that are equal/higher priority OR landmark announcements
    const kept: QueuedVoiceItem[] = [];
    for (const q of this.voiceQueue) {
      if (q.priority >= item.priority || q.key === 'location') {
        kept.push(q);
      } else {
        q.onComplete?.();
      }
    }
    this.voiceQueue = kept;

    // Prevent duplicate queued events or re-queuing what is currently speaking
    if (item.key !== 'location' && this.voiceQueue.some((q) => q.key === item.key)) {
      item.onComplete?.();
      return;
    }
    if (item.key === 'location') {
      // Replace any older unplayed landmark announcement with the latest one
      this.voiceQueue = this.voiceQueue.filter((q) => q.key !== 'location');
    }
    if (this.isSpeaking && this.currentKey === item.key && item.key !== 'location') {
      item.onComplete?.();
      return;
    }

    // NEVER prematurely cancel or overlap an actively speaking dialogue — wait for completion!
    if (this.isSpeaking) {
      if (this.voiceQueue.length < 3) {
        this.voiceQueue.push(item);
        this.voiceQueue.sort((a, b) => b.priority - a.priority);
      } else {
        const lowestIdx = this.voiceQueue.reduce(
          (minIdx, q, idx, arr) => (q.priority < arr[minIdx].priority ? idx : minIdx),
          0
        );
        if (item.priority > this.voiceQueue[lowestIdx].priority) {
          this.voiceQueue[lowestIdx].onComplete?.();
          this.voiceQueue[lowestIdx] = item;
          this.voiceQueue.sort((a, b) => b.priority - a.priority);
        } else {
          item.onComplete?.();
        }
      }
      return;
    }

    this.voiceQueue.push(item);
    this.voiceQueue.sort((a, b) => b.priority - a.priority);
    void this.processVoiceQueue();
  }

  public clearVoiceQueue(): void {
    this.voiceQueue = [];
    this.stopCurrentVoice();
  }

  private stopCurrentVoice(): void {
    this.playbackGen++;
    if (this.queueNextTimer !== null) {
      clearTimeout(this.queueNextTimer);
      this.queueNextTimer = null;
    }
    if (this.speakDelayTimer !== null) {
      clearTimeout(this.speakDelayTimer);
      this.speakDelayTimer = null;
    }
    if (this.speechKeepAliveTimer !== null) {
      clearInterval(this.speechKeepAliveTimer);
      this.speechKeepAliveTimer = null;
    }
    if (this.speechFallbackTimer !== null) {
      clearTimeout(this.speechFallbackTimer);
      this.speechFallbackTimer = null;
    }
    if (this.subtitleClearTimer !== null) {
      clearTimeout(this.subtitleClearTimer);
      this.subtitleClearTimer = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.activeUtterance = null;
    if (this.activeAudioElement) {
      this.activeAudioElement.onended = null;
      this.activeAudioElement.onerror = null;
      this.activeAudioElement.pause();
      this.activeAudioElement.src = '';
      this.activeAudioElement = null;
    }
    this.isSpeaking = false;
    this.currentKey = null;
    this.onVoiceDisplay?.(null);
  }

  private async processVoiceQueue(): Promise<void> {
    if (this.isSpeaking || this.voiceQueue.length === 0) return;
    if (this.subtitleClearTimer !== null) {
      clearTimeout(this.subtitleClearTimer);
      this.subtitleClearTimer = null;
    }
    const next = this.voiceQueue.shift()!;
    this.isSpeaking = true;
    this.currentPriority = next.priority;
    this.currentKey = next.key;
    this.lastPlayedTimestamps.set(next.key, performance.now());
    const gen = ++this.playbackGen;

    const speakerName = this.speakers[next.speaker]?.name || 'LUV';
    let subtitleShown = false;
    const showSubtitle = () => {
      if (subtitleShown || gen !== this.playbackGen || !this.isSpeaking) return;
      subtitleShown = true;
      if (this.subtitleClearTimer !== null) {
        clearTimeout(this.subtitleClearTimer);
        this.subtitleClearTimer = null;
      }
      this.onVoiceDisplay?.({
        text: next.text,
        romanized: next.romanized,
        key: next.key,
        speakerId: next.speaker,
        speakerName,
      });
      this.playSpeakerCue(next.speaker);
    };

    const finish = () => {
      if (gen !== this.playbackGen || !this.isSpeaking) return;
      if (this.speechFallbackTimer !== null) {
        clearTimeout(this.speechFallbackTimer);
        this.speechFallbackTimer = null;
      }
      if (this.speechKeepAliveTimer !== null) {
        clearInterval(this.speechKeepAliveTimer);
        this.speechKeepAliveTimer = null;
      }
      if (this.speakDelayTimer !== null) {
        clearTimeout(this.speakDelayTimer);
        this.speakDelayTimer = null;
      }
      this.activeUtterance = null;
      this.currentPriority = 1;
      this.currentKey = null;
      next.onComplete?.();

      if (this.voiceQueue.length > 0) {
        // Brief clean pause so consecutive dialogues never collide or blur together
        this.queueNextTimer = window.setTimeout(() => {
          this.queueNextTimer = null;
          if (gen !== this.playbackGen) return;
          this.isSpeaking = false;
          void this.processVoiceQueue();
        }, 260);
      } else {
        this.isSpeaking = false;
        this.subtitleClearTimer = window.setTimeout(() => {
          if (!this.isSpeaking) {
            this.onVoiceDisplay?.(null);
          }
        }, 650);
      }
    };

    const vol = this.getEffectiveVoiceVolume();
    if (vol <= 0.01) {
      showSubtitle();
      const silentDuration = Math.max(1800, Math.min(4200, next.text.length * 50));
      this.speechFallbackTimer = window.setTimeout(finish, silentDuration);
      return;
    }

    // 1. Custom user-provided audio clip URL
    if (next.audioUrl && next.audioUrl.trim().length > 0) {
      showSubtitle();
      this.playHtmlAudio(next.audioUrl, vol, gen, finish, () => {
        this.speakViaSynthesis(next, gen, finish);
      });
      return;
    }

    // 2. Gemini 3.8 Hindi TTS audio (cached or fetched cleanly without premature timeout)
    const cachedKey = this.getTtsCacheKey(
      this.normalizeHindiPronunciation(next.text),
      next.speaker
    );
    let ttsUrl = this.ttsBlobCache.get(cachedKey) || null;
    if (!ttsUrl && this.serverTtsAvailable) {
      if (next.priority >= 4) showSubtitle();
      ttsUrl = await this.fetchGeminiTtsUrl(next.text, next.speaker, 8500);
      if (gen !== this.playbackGen || !this.isSpeaking) return;
    }

    if (ttsUrl) {
      showSubtitle();
      this.playHtmlAudio(ttsUrl, vol, gen, finish, () => {
        this.speakViaSynthesis(next, gen, finish);
      });
      return;
    }

    // 3. Hardened Web Speech Synthesis fallback
    showSubtitle();
    this.speakViaSynthesis(next, gen, finish);
  }

  private playHtmlAudio(
    url: string,
    volume: number,
    gen: number,
    onDone: () => void,
    onErrorFallback: () => void
  ): void {
    if (gen !== this.playbackGen) return;
    const audio = new Audio(url);
    audio.volume = volume;
    this.activeAudioElement = audio;
    const startedAt = performance.now();

    const armHtmlWatchdog = (delayMs: number) => {
      this.speechFallbackTimer = window.setTimeout(() => {
        if (gen !== this.playbackGen) return;
        const stillPlaying =
          !audio.ended &&
          !audio.paused &&
          Number.isFinite(audio.duration) &&
          audio.currentTime < audio.duration - 0.05;
        if (stillPlaying && performance.now() - startedAt < 38000) {
          armHtmlWatchdog(1500);
          return;
        }
        this.activeAudioElement = null;
        onDone();
      }, delayMs);
    };
    armHtmlWatchdog(25000);

    audio.onended = () => {
      if (gen !== this.playbackGen) return;
      this.activeAudioElement = null;
      onDone();
    };
    audio.onerror = () => {
      if (gen !== this.playbackGen) return;
      this.activeAudioElement = null;
      if (this.speechFallbackTimer !== null) {
        clearTimeout(this.speechFallbackTimer);
        this.speechFallbackTimer = null;
      }
      onErrorFallback();
    };

    void audio.play().catch(() => {
      if (gen !== this.playbackGen) return;
      this.activeAudioElement = null;
      if (this.speechFallbackTimer !== null) {
        clearTimeout(this.speechFallbackTimer);
        this.speechFallbackTimer = null;
      }
      onErrorFallback();
    });
  }

  private speakViaSynthesis(
    item: QueuedVoiceItem,
    gen: number,
    onDone: () => void
  ): void {
    if (gen !== this.playbackGen) return;
    const vol = this.getEffectiveVoiceVolume();

    if (!('speechSynthesis' in window) || vol <= 0.01) {
      const waitMs = Math.max(2200, Math.min(5000, item.text.length * 60));
      this.speechFallbackTimer = window.setTimeout(onDone, waitMs);
      return;
    }

    if (this.availableVoices.length === 0) {
      const loaded = window.speechSynthesis.getVoices();
      if (loaded.length > 0) {
        this.availableVoices = loaded;
        this.assignDistinctVoices();
      }
    }

    const assignedVoice = this.singleVoiceMode
      ? this.unifiedVoice
      : this.assignedSpeakerVoices[item.speaker] || this.unifiedVoice;

    const hasHindiVoice = assignedVoice ? this.isHindiVoice(assignedVoice) : false;
    const spokenText = hasHindiVoice
      ? this.normalizeHindiPronunciation(item.text)
      : item.romanized;

    const startedAt = performance.now();
    const initialWatchdogMs = Math.max(7000, Math.min(26000, spokenText.length * 195 + 4500));
    const armSpeechWatchdog = (delayMs: number) => {
      this.speechFallbackTimer = window.setTimeout(() => {
        if (gen !== this.playbackGen) return;
        // Wait while the browser is genuinely still speaking (up to 38s safety cap)
        if (window.speechSynthesis.speaking && performance.now() - startedAt < 38000) {
          armSpeechWatchdog(1500);
          return;
        }
        onDone();
      }, delayMs);
    };
    armSpeechWatchdog(initialWatchdogMs);

    try {
      const utterance = new SpeechSynthesisUtterance(spokenText);
      this.activeUtterance = utterance;

      if (assignedVoice) {
        utterance.voice = assignedVoice;
        utterance.lang = assignedVoice.lang || (hasHindiVoice ? 'hi-IN' : 'en-IN');
      } else {
        utterance.lang = hasHindiVoice ? 'hi-IN' : 'en-IN';
      }
      utterance.pitch = item.pitch;
      utterance.rate = item.rate;
      utterance.volume = vol;

      utterance.onend = () => {
        if (gen === this.playbackGen) onDone();
      };
      utterance.onerror = () => {
        if (gen === this.playbackGen) onDone();
      };

      // Chrome local-voice keepalive only (pausing remote Google voices can cut them off early)
      if (this.speechKeepAliveTimer !== null) {
        clearInterval(this.speechKeepAliveTimer);
        this.speechKeepAliveTimer = null;
      }
      if (!assignedVoice || assignedVoice.localService) {
        this.speechKeepAliveTimer = window.setInterval(() => {
          if (gen !== this.playbackGen) return;
          if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
            window.speechSynthesis.pause();
            window.speechSynthesis.resume();
          }
        }, 12000);
      }

      const wasActive = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      if (wasActive) {
        window.speechSynthesis.cancel();
        this.speakDelayTimer = window.setTimeout(() => {
          if (gen !== this.playbackGen) return;
          window.speechSynthesis.speak(utterance);
        }, 80);
      } else {
        window.speechSynthesis.speak(utterance);
      }
    } catch {
      // Watchdog handles completion
    }
  }

  public dispose(): void {
    this.stopMusic();
    this.clearVoiceQueue();
    this.ttsBlobCache.forEach((url) => URL.revokeObjectURL(url));
    this.ttsBlobCache.clear();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
