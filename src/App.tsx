import { useEffect, useRef, useState } from 'react';
import {
  Play,
  HelpCircle,
  Volume2,
  RotateCcw,
  Home,
  Gem,
  MapPin,
  Shield,
  Gauge,
  Flame,
  Coins,
  Check,
} from 'lucide-react';
import { AudioManager } from './game/AudioManager';
import { GameEngine } from './game/GameEngine';
import {
  AudioSettings,
  ControlState,
  DifficultyLevel,
  HudSnapshot,
  VoiceEventKey,
} from './game/types';
import { GameHud } from './components/GameHud';
import { HowToPlayModal } from './components/HowToPlayModal';
import { SoundSettingsModal } from './components/SoundSettingsModal';
import { BUNDI_LANDMARKS } from './game/dialogueConfig';

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  cameraMode: 'chase',
  difficulty: 'easy',
  speedKmh: 0,
  distanceMeters: 0,
  score: 0,
  bestScore: 0,
  health: 160,
  maxHealth: 160,
  coins: 0,
  diamonds: 0,
  combo: 0,
  boostActive: false,
  damageFlash: 0,
  topSpeedKmh: 0,
  currentLocation: 'बालचंद पाड़ा • बूंदी',
  discoveredLocations: [],
  locationNotification: null,
  floatingScoreNotice: null,
  activeDialogue: null,
};

const DIFFICULTY_CARDS: Array<{
  id: DifficultyLevel;
  title: string;
  taglineHi: string;
  sublabel: string;
  icon: typeof Shield;
  borderIdle: string;
  borderSelected: string;
  accentText: string;
  badgeClass: string;
}> = [
  {
    id: 'easy',
    title: 'EASY',
    taglineHi: 'आराम से खेलो!',
    sublabel: 'Smooth · Slow · Forgiving',
    icon: Shield,
    borderIdle: 'border-cyan-500/30 hover:border-cyan-400/70',
    borderSelected:
      'border-cyan-300 bg-[#072033]/95 shadow-[0_0_24px_rgba(34,211,238,0.42)]',
    accentText: 'text-cyan-300',
    badgeClass: 'bg-cyan-400 text-slate-950',
  },
  {
    id: 'normal',
    title: 'NORMAL',
    taglineHi: 'अब असली रेस शुरू!',
    sublabel: 'Balanced Arcade Pace',
    icon: Gauge,
    borderIdle: 'border-purple-500/30 hover:border-purple-400/70',
    borderSelected:
      'border-purple-400 bg-[#1a0d36]/95 shadow-[0_0_24px_rgba(192,132,252,0.42)]',
    accentText: 'text-purple-300',
    badgeClass: 'bg-purple-400 text-slate-950',
  },
  {
    id: 'hard',
    title: 'HARD',
    taglineHi: 'हिम्मत है तो खेलो!',
    sublabel: 'High Speed · Heavy Traffic',
    icon: Flame,
    borderIdle: 'border-amber-500/30 hover:border-amber-400/75',
    borderSelected:
      'border-amber-400 bg-[#2a1219]/95 shadow-[0_0_24px_rgba(251,191,36,0.45)]',
    accentText: 'text-amber-300',
    badgeClass: 'bg-amber-400 text-slate-950',
  },
];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const audioRef = useRef<AudioManager | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>({
    muted: false,
    masterVolume: 0.85,
    musicVolume: 0.55,
    sfxVolume: 0.8,
    voiceVolume: 1.0,
  });
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showSoundSettings, setShowSoundSettings] = useState(false);
  const [singleVoiceMode, setSingleVoiceMode] = useState(false);
  const [unifiedVoiceURI, setUnifiedVoiceURI] = useState('');
  const [showTouchControls, setShowTouchControls] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  });

  // Initialize isolated Three.js engine and Web Audio manager once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const audio = new AudioManager();
    audioRef.current = audio;
    setAudioSettings(audio.getSettings());
    setSingleVoiceMode(audio.getSingleVoiceMode());
    setUnifiedVoiceURI(audio.getUnifiedVoiceURI());

    const engine = new GameEngine(mount, audio, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, []);

  // Keyboard controls + blur safety
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const engine = engineRef.current;
      if (!engine) return;

      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          engine.setControl('left', true);
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          engine.setControl('right', true);
          break;
        case 'ArrowUp':
        case 'KeyW':
          e.preventDefault();
          engine.setControl('accelerate', true);
          break;
        case 'ArrowDown':
        case 'KeyS':
          e.preventDefault();
          engine.setControl('brake', true);
          break;
        case 'KeyC':
          e.preventDefault();
          engine.toggleCameraMode();
          break;
        case 'Space':
          e.preventDefault();
          if (hud.phase === 'menu' && !showHowToPlay && !showSoundSettings) {
            engine.startGame();
          } else if (hud.phase === 'playing' || hud.phase === 'paused') {
            engine.togglePause();
          }
          break;
        case 'Escape':
          if (showHowToPlay) setShowHowToPlay(false);
          else if (showSoundSettings) setShowSoundSettings(false);
          else if (hud.phase === 'playing' || hud.phase === 'paused') {
            engine.togglePause();
          }
          break;
        case 'Enter':
          if (hud.phase === 'menu' && !showHowToPlay && !showSoundSettings) {
            engine.startGame();
          }
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          engine.setControl('left', false);
          break;
        case 'ArrowRight':
        case 'KeyD':
          engine.setControl('right', false);
          break;
        case 'ArrowUp':
        case 'KeyW':
          engine.setControl('accelerate', false);
          break;
        case 'ArrowDown':
        case 'KeyS':
          engine.setControl('brake', false);
          break;
      }
    };

    const handleBlur = () => {
      engineRef.current?.clearControls();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [hud.phase, showHowToPlay, showSoundSettings]);

  const handleStartGame = () => {
    setShowHowToPlay(false);
    setShowSoundSettings(false);
    engineRef.current?.startGame();
  };

  const handleSelectDifficulty = (level: DifficultyLevel) => {
    engineRef.current?.setDifficulty(level);
  };

  const handleUpdateAudioSettings = (partial: Partial<AudioSettings>) => {
    if (!audioRef.current) return;
    audioRef.current.unlock();
    setAudioSettings(audioRef.current.updateSettings(partial));
  };

  const handleToggleMute = () => {
    if (!audioRef.current) return;
    audioRef.current.unlock();
    setAudioSettings(audioRef.current.toggleMute());
  };

  const handleOpenSoundSettingsFromHud = () => {
    audioRef.current?.unlock();
    if (hud.phase === 'playing') {
      engineRef.current?.togglePause();
    }
    setShowSoundSettings(true);
  };

  const handlePreviewVoice = (key: VoiceEventKey) => {
    if (!audioRef.current) return;
    audioRef.current.unlock();
    audioRef.current.queueVoice(key, 5);
  };

  const handleControlChange = (key: keyof ControlState, pressed: boolean) => {
    engineRef.current?.setControl(key, pressed);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050814]">
      {/* Isolated Three.js Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* ==================== MAIN MENU OVERLAY ==================== */}
      {hud.phase === 'menu' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 overflow-y-auto">
          {/* Top-Left Brand Lockup */}
          <div className="pointer-events-auto max-w-xl">
            <svg
              viewBox="0 0 560 120"
              className="w-full max-w-[420px] drop-shadow-[0_4px_18px_rgba(0,229,255,0.35)]"
              aria-label="LUV – CRAZY DRIVE"
            >
              <defs>
                <linearGradient id="luvTitleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="55%" stopColor="#f8fafc" />
                  <stop offset="100%" stopColor="#c084fc" />
                </linearGradient>
              </defs>
              <polygon points="6,14 28,14 14,56 0,56" fill="#00e5ff" opacity="0.9" />
              <polygon points="32,14 44,14 30,56 18,56" fill="#a855f7" opacity="0.85" />
              <text
                x="56"
                y="54"
                fill="url(#luvTitleGrad)"
                fontFamily="Orbitron, sans-serif"
                fontWeight="900"
                fontSize="44"
                letterSpacing="3"
              >
                LUV
              </text>
              <text
                x="185"
                y="51"
                fill="#38bdf8"
                fontFamily="Orbitron, sans-serif"
                fontWeight="700"
                fontSize="30"
              >
                – CRAZY DRIVE
              </text>
              <line
                x1="56"
                y1="72"
                x2="495"
                y2="72"
                stroke="#00e5ff"
                strokeWidth="2.5"
                strokeOpacity="0.65"
              />
              <text
                x="56"
                y="98"
                fill="#fbbf24"
                fontFamily="Chakra Petch, sans-serif"
                fontWeight="700"
                fontSize="16"
                letterSpacing="3.5"
              >
                BUNDI EDITION · BALCHAND PARA, RAJASTHAN
              </text>
            </svg>

            {hud.bestScore > 0 && (
              <div className="mt-1.5 pl-2 font-hud text-sm font-semibold text-amber-300">
                High Score: <span className="font-mono-num">{hud.bestScore.toLocaleString()}</span>
              </div>
            )}
          </div>

          {/* Bottom Deck: 3 Futuristic Difficulty Cards + Start Actions */}
          <div className="pointer-events-auto flex flex-col items-start gap-3.5 max-w-3xl">
            {/* Three Glowing Difficulty Selection Cards */}
            <div className="w-full">
              <div className="mb-1.5 font-hud text-[11px] font-bold tracking-[0.2em] text-cyan-300/90 uppercase">
                Select Race Difficulty
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {DIFFICULTY_CARDS.map((card) => {
                  const Icon = card.icon;
                  const selected = hud.difficulty === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleSelectDifficulty(card.id)}
                      className={`group relative flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                        selected
                          ? card.borderSelected
                          : `bg-[#070d23]/88 ${card.borderIdle}`
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Icon className={`h-4 w-4 ${card.accentText}`} />
                          <span
                            className={`font-display text-sm font-black tracking-wider ${card.accentText}`}
                          >
                            {card.title}
                          </span>
                        </div>
                        {selected && (
                          <span
                            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-hud text-[9px] font-extrabold tracking-wider uppercase ${card.badgeClass}`}
                          >
                            <Check className="h-2.5 w-2.5" />
                            Selected
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-sm font-bold text-white">
                        “{card.taglineHi}”
                      </div>
                      <div className="mt-0.5 font-hud text-[10px] font-medium text-slate-400">
                        {card.sublabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleStartGame}
                className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-cyan-400 px-7 font-display text-sm sm:text-base font-black tracking-wider text-slate-950 uppercase shadow-[0_0_24px_rgba(34,211,238,0.5)] transition-transform hover:scale-[1.02] hover:bg-cyan-300 active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                Start Game
              </button>

              <button
                type="button"
                onClick={() => setShowHowToPlay(true)}
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-600 bg-[#080f28]/90 px-5 font-hud text-sm font-bold tracking-wide text-slate-100 uppercase transition-colors hover:border-cyan-400 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="h-4 w-4 text-cyan-300" />
                How To Play
              </button>

              <button
                type="button"
                onClick={() => {
                  audioRef.current?.unlock();
                  setShowSoundSettings(true);
                }}
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-600 bg-[#080f28]/90 px-5 font-hud text-sm font-bold tracking-wide text-slate-100 uppercase transition-colors hover:border-purple-400 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="h-4 w-4 text-purple-300" />
                Sound Settings
              </button>
            </div>

            <div className="text-xs font-medium text-slate-300/90">
              A/D or ←/→ Steer · W/↑ Boost · S/↓ Brake · C Cockpit View · Space Start/Pause
            </div>
          </div>
        </div>
      )}

      {/* ==================== ACTIVE GAMEPLAY HUD ==================== */}
      {(hud.phase === 'starting' || hud.phase === 'playing') && (
        <GameHud
          hud={hud}
          muted={audioSettings.muted}
          showTouchControls={showTouchControls}
          onToggleTouchControls={() => setShowTouchControls((v) => !v)}
          onToggleMute={handleToggleMute}
          onOpenSoundSettings={handleOpenSoundSettingsFromHud}
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          onControlChange={handleControlChange}
        />
      )}

      {/* ==================== PAUSE MODAL ==================== */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#030614]/82 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-cyan-500/40 bg-[#080e24] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-black tracking-wider text-cyan-300 uppercase">
              Race Paused
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              LUV is taking a chai break at {hud.currentLocation}.
            </p>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.resumeGame()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-cyan-400 font-hud text-sm font-bold tracking-wider text-slate-950 uppercase hover:bg-cyan-300 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                Resume Race
              </button>
              <button
                type="button"
                onClick={handleStartGame}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 font-hud text-sm font-bold tracking-wider text-white uppercase hover:border-cyan-400 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Restart
              </button>
              <button
                type="button"
                onClick={() => setShowSoundSettings(true)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 font-hud text-sm font-bold tracking-wider text-white uppercase hover:border-purple-400 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                Sound Settings
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 font-hud text-sm font-bold tracking-wider text-slate-300 uppercase hover:border-rose-400 hover:text-white cursor-pointer"
              >
                <Home className="h-4 w-4" />
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== GAME OVER OVERLAY ==================== */}
      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#030614]/82 p-4">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-rose-500/45 bg-[#0a0d22] p-6 sm:p-7 text-center shadow-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-black tracking-wider text-rose-400 uppercase">
              GAME OVER
            </h2>
            <p className="mt-1.5 font-hud text-base font-bold tracking-widest text-cyan-300 uppercase">
              LUV HAS LEFT THE RACE!
            </p>

            {hud.activeDialogue && (
              <div className="mt-4 rounded-xl border border-purple-500/35 bg-slate-900/90 px-4 py-2.5 text-sm font-semibold text-white">
                “{hud.activeDialogue.text}”
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3 text-left">
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="text-[11px] text-slate-400 uppercase font-hud">Final Score</div>
                <div className="font-mono-num text-xl font-bold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="text-[11px] text-slate-400 uppercase font-hud">Best Score</div>
                <div className="font-mono-num text-xl font-bold text-amber-300">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="flex items-center gap-1 text-[11px] text-slate-400 uppercase font-hud">
                  <Coins className="h-3.5 w-3.5 text-amber-300" />
                  Total Coins
                </div>
                <div className="font-mono-num text-lg font-bold text-amber-300">
                  {hud.coins}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="flex items-center gap-1 text-[11px] text-slate-400 uppercase font-hud">
                  <Gem className="h-3.5 w-3.5 text-cyan-300" />
                  Total Diamonds
                </div>
                <div className="font-mono-num text-lg font-bold text-cyan-300">
                  {hud.diamonds}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="text-[11px] text-slate-400 uppercase font-hud">Total Distance</div>
                <div className="font-mono-num text-lg font-bold text-purple-300">
                  {hud.distanceMeters} m
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                <div className="flex items-center gap-1 text-[11px] text-slate-400 uppercase font-hud">
                  <MapPin className="h-3.5 w-3.5 text-amber-300" />
                  Locations
                </div>
                <div className="font-mono-num text-lg font-bold text-amber-300">
                  {hud.discoveredLocations.length} / {BUNDI_LANDMARKS.length}
                </div>
              </div>
            </div>

            {hud.discoveredLocations.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-500/25 bg-slate-900/70 p-3 text-left">
                <div className="font-hud text-[10px] font-bold tracking-widest text-amber-300 uppercase">
                  Bundi Landmarks Discovered
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {hud.discoveredLocations.map((loc) => (
                    <span
                      key={loc}
                      className="rounded-md border border-amber-400/30 bg-amber-950/40 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
                    >
                      {loc}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleStartGame}
                className="flex-1 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-cyan-400 font-display text-sm font-black tracking-wider text-slate-950 uppercase hover:bg-cyan-300 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="flex-1 inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-900 font-hud text-sm font-bold tracking-wider text-white uppercase hover:border-cyan-400 cursor-pointer whitespace-nowrap"
              >
                <Home className="h-4 w-4" />
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODALS ==================== */}
      {showHowToPlay && <HowToPlayModal onClose={() => setShowHowToPlay(false)} />}

      {showSoundSettings && (
        <SoundSettingsModal
          settings={audioSettings}
          availableVoices={audioRef.current?.getAvailableVoices() ?? []}
          singleVoiceMode={singleVoiceMode}
          unifiedVoiceURI={unifiedVoiceURI}
          getAssignedVoiceLabel={(id) =>
            audioRef.current?.getAssignedVoiceLabel(id) ?? 'System Default Hindi'
          }
          onToggleSingleVoiceMode={(enabled) => {
            audioRef.current?.setSingleVoiceMode(enabled);
            setSingleVoiceMode(enabled);
          }}
          onChangeUnifiedVoice={(uri) => {
            audioRef.current?.setUnifiedVoiceURI(uri);
            setUnifiedVoiceURI(uri);
          }}
          onUpdateSettings={handleUpdateAudioSettings}
          onPreviewVoice={handlePreviewVoice}
          onReloadDialogues={() => audioRef.current?.reloadDialogues()}
          onClose={() => setShowSoundSettings(false)}
        />
      )}
    </div>
  );
}
