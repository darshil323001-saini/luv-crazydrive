import React from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Pause,
  Volume2,
  VolumeX,
  Zap,
  Octagon,
  Gamepad2,
  Gem,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react';
import { ControlState, HudSnapshot, SpeakerId } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onOpenSoundSettings: () => void;
  onTogglePause: () => void;
  onToggleCamera: () => void;
  onControlChange: (key: keyof ControlState, pressed: boolean) => void;
}

const SPEAKER_BADGE_STYLES: Record<SpeakerId, string> = {
  luv: 'text-cyan-300',
  male_passenger: 'text-amber-300',
  female_passenger: 'text-pink-300',
  male_pedestrian: 'text-rose-300',
  female_announcer: 'text-emerald-300',
  male_commentator: 'text-purple-300',
};

const DIFFICULTY_BADGE_STYLES = {
  easy: 'border-emerald-400/50 bg-emerald-950/75 text-emerald-300',
  normal: 'border-purple-400/50 bg-purple-950/75 text-purple-300',
  hard: 'border-amber-400/55 bg-rose-950/75 text-amber-300',
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  showTouchControls,
  onToggleTouchControls,
  onToggleMute,
  onOpenSoundSettings,
  onTogglePause,
  onToggleCamera,
  onControlChange,
}) => {
  const healthPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const healthBarColor =
    healthPct > 60 ? 'bg-cyan-400' : healthPct > 30 ? 'bg-amber-400' : 'bg-rose-500';

  const speakerColorClass = hud.activeDialogue
    ? SPEAKER_BADGE_STYLES[hud.activeDialogue.speakerId] || 'text-cyan-300'
    : 'text-cyan-300';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Damage Red Screen Flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 border-8 border-rose-500/80 bg-rose-600/20 transition-opacity"
          style={{ opacity: Math.min(0.85, hud.damageFlash) }}
        />
      )}

      {/* Boost Speed Vignette */}
      {hud.boostActive && (
        <div className="animate-speed-vignette pointer-events-none fixed inset-0 border-4 border-cyan-400/35" />
      )}

      {/* TOP BAR HUD */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Driver LUV + Health + Diamonds/Coins + Current Bundi Location */}
        <div className="pointer-events-auto min-w-[178px] sm:min-w-[244px] rounded-xl border border-cyan-500/35 bg-[#060b1d]/90 px-3.5 py-2.5 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div>
                <div className="font-hud text-[10px] font-semibold tracking-widest text-cyan-300 uppercase">
                  Driver
                </div>
                <div className="font-display text-base sm:text-lg font-extrabold tracking-wider text-white">
                  LUV
                </div>
              </div>
              <span
                className={`rounded border px-1.5 py-0.5 font-hud text-[9px] font-bold tracking-wider uppercase ${
                  DIFFICULTY_BADGE_STYLES[hud.difficulty]
                }`}
              >
                {hud.difficulty}
              </span>
            </div>

            <div className="text-right">
              <div className="font-hud text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
                Hull
              </div>
              <div
                className={`font-mono-num text-sm font-bold ${
                  healthPct > 60
                    ? 'text-cyan-300'
                    : healthPct > 30
                    ? 'text-amber-300'
                    : 'text-rose-400'
                }`}
              >
                {Math.round(healthPct)}%
              </div>
            </div>
          </div>

          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-150 ${healthBarColor}`}
              style={{ width: `${healthPct}%` }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-mono-num">
            <span className="text-amber-300 font-semibold">Coins: {hud.coins}</span>
            <span className="inline-flex items-center gap-1 font-bold text-cyan-300">
              <Gem className="h-3.5 w-3.5 text-cyan-300" />
              {hud.diamonds}
            </span>
            {hud.combo > 1 && (
              <span className="font-bold text-amber-300">x{Math.min(hud.combo, 5)}</span>
            )}
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 border-t border-slate-800/90 pt-1.5 text-[11px]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate font-semibold text-amber-200 max-w-[165px] sm:max-w-[210px]">
              {hud.currentLocation}
            </span>
          </div>
        </div>

        {/* Top-Center: Multi-Speaker Hindi Dialogue Banner */}
        <div className="hidden md:flex flex-1 flex-col items-center gap-2 px-2">
          {hud.activeDialogue && (
            <div className="max-w-lg rounded-xl border border-cyan-400/50 bg-[#080f29]/94 px-5 py-2.5 text-center shadow-xl">
              <div
                className={`font-hud text-[11px] font-bold tracking-widest uppercase ${speakerColorClass}`}
              >
                {hud.activeDialogue.speakerName} · Voice Radio
              </div>
              <div className="mt-0.5 text-base font-bold text-white">
                “{hud.activeDialogue.text}”
              </div>
            </div>
          )}

          {/* Location Discovered Notification (Desktop Center) */}
          {hud.locationNotification && (
            <div
              key={hud.locationNotification.id}
              className="animate-location-toast pointer-events-none flex items-center gap-3.5 rounded-xl border border-amber-400/70 bg-[#070d24]/95 px-5 py-3 shadow-[0_0_28px_rgba(251,191,36,0.28),0_0_16px_rgba(34,211,238,0.2)]"
            >
              <div className="animate-pin-float flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-400/60 bg-amber-500/15 text-amber-300">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="text-left">
                <div className="font-hud text-[10px] font-bold tracking-[0.2em] text-cyan-300 uppercase">
                  LOCATION DISCOVERED
                </div>
                <div className="mt-0.5 text-base font-extrabold text-amber-300">
                  {hud.locationNotification.landmarkName}
                </div>
                <div className="font-hud text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
                  BALCHAND PARA • BUNDI, RAJASTHAN
                </div>
                <div className="mt-0.5 font-hud text-[9px] font-bold tracking-[0.18em] text-emerald-300 uppercase">
                  NEW LOCATION UNLOCKED
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Telemetry + Action Buttons */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-2.5 sm:gap-4 rounded-xl border border-purple-500/35 bg-[#060b1d]/90 px-3 sm:px-3.5 py-2.5 shadow-lg">
            <div className="text-right">
              <div className="font-hud text-[10px] font-semibold tracking-widest text-purple-300 uppercase">
                Score
              </div>
              <div className="font-mono-num text-sm sm:text-xl font-bold text-white">
                {hud.score.toLocaleString()}
              </div>
            </div>

            <div className="h-7 w-px bg-slate-800" />

            <div className="text-right">
              <div className="font-hud text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
                Dist
              </div>
              <div className="font-mono-num text-xs sm:text-base font-bold text-slate-100">
                {hud.distanceMeters}m
              </div>
            </div>

            <div className="h-7 w-px bg-slate-800" />

            <div className="text-right">
              <div className="font-hud text-[10px] font-semibold tracking-widest text-cyan-300 uppercase">
                Speed
              </div>
              <div className="font-mono-num text-sm sm:text-xl font-extrabold text-cyan-300">
                {hud.speedKmh}{' '}
                <span className="text-[10px] font-semibold text-slate-400">KM/H</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onToggleCamera}
              title="Switch Camera (C)"
              className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080f28]/92 px-2.5 sm:px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Camera className="h-4 w-4 text-cyan-300" />
              <span className="hidden sm:inline">
                {hud.cameraMode === 'cockpit' ? 'Cockpit' : 'Chase'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTouchControls}
              title="Toggle On-Screen Touch Controls"
              className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                showTouchControls
                  ? 'border-cyan-400 bg-cyan-950/85 text-cyan-300'
                  : 'border-slate-700 bg-[#080f28]/92 text-slate-300 hover:border-cyan-400 hover:text-white'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenSoundSettings}
              title="Sound & Voice Settings"
              aria-label="Sound Settings"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#080f28]/92 text-slate-200 transition-colors hover:border-purple-400 hover:text-white cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4 text-purple-300" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Unmute Sound' : 'Mute Sound'}
              aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#080f28]/92 text-slate-200 transition-colors hover:border-cyan-400 hover:text-white cursor-pointer"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-cyan-300" />
              )}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              title="Pause Race (Space)"
              aria-label="Pause Race"
              className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080f28]/92 px-2.5 sm:px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Pause className="h-4 w-4 text-purple-300" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Subtitle Banner & Location Toast */}
      <div className="md:hidden flex flex-col items-center gap-2 mt-2">
        {hud.activeDialogue && (
          <div className="max-w-sm rounded-xl border border-cyan-400/50 bg-[#080f29]/94 px-4 py-2 text-center shadow-lg">
            <div
              className={`font-hud text-[10px] font-bold tracking-widest uppercase ${speakerColorClass}`}
            >
              {hud.activeDialogue.speakerName}
            </div>
            <div className="text-sm font-bold text-white">“{hud.activeDialogue.text}”</div>
          </div>
        )}

        {hud.locationNotification && (
          <div
            key={hud.locationNotification.id}
            className="animate-location-toast pointer-events-none flex items-center gap-3 rounded-xl border border-amber-400/70 bg-[#070d24]/95 px-4 py-2.5 shadow-[0_0_22px_rgba(251,191,36,0.25)]"
          >
            <div className="animate-pin-float flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/60 bg-amber-500/15 text-amber-300">
              <MapPin className="h-4 w-4" />
            </div>
            <div className="text-left">
              <div className="font-hud text-[9px] font-bold tracking-[0.18em] text-cyan-300 uppercase">
                LOCATION DISCOVERED
              </div>
              <div className="text-sm font-extrabold text-amber-300">
                {hud.locationNotification.landmarkName}
              </div>
              <div className="font-hud text-[9px] font-semibold tracking-wider text-slate-300 uppercase">
                BALCHAND PARA • BUNDI, RAJASTHAN
              </div>
              <div className="font-hud text-[8px] font-bold tracking-[0.16em] text-emerald-300 uppercase">
                NEW LOCATION UNLOCKED
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating Diamond +SCORE Celebration Notice */}
      {hud.floatingScoreNotice && hud.phase === 'playing' && (
        <div
          key={hud.floatingScoreNotice.id}
          className="animate-score-pop pointer-events-none mx-auto my-2 flex items-center gap-2 rounded-xl border border-cyan-300/70 bg-[#07152f]/92 px-4 py-1.5 shadow-[0_0_24px_rgba(34,211,238,0.45)]"
        >
          <Gem className="h-4 w-4 text-amber-300" />
          <span className="font-display text-sm sm:text-base font-black tracking-wider text-amber-300">
            {hud.floatingScoreNotice.text}
          </span>
        </div>
      )}

      {/* Starting Countdown / Seatbelt Cue */}
      {hud.phase === 'starting' && (
        <div className="mx-auto my-auto text-center">
          <div className="rounded-2xl border border-cyan-400/50 bg-[#070d24]/92 px-7 py-4 shadow-2xl">
            <div className="font-hud text-xs font-bold tracking-[0.22em] text-amber-300 uppercase">
              Balchand Para · Bundi, Rajasthan
            </div>
            <div className="mt-1 font-display text-2xl sm:text-3xl font-black tracking-wider text-cyan-300">
              ENGINES ONLINE
            </div>
            <div className="mt-1 text-base sm:text-lg font-bold text-white">
              LUV, सीट बेल्ट लगा लो!
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM TOUCH CONTROLS (Mobile + Optional Desktop Toggle) */}
      {showTouchControls && hud.phase === 'playing' ? (
        <div className="pointer-events-auto flex items-end justify-between gap-4 pb-1">
          {/* Left / Right Steering */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Steer Left"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onControlChange('left', true);
              }}
              onPointerUp={() => onControlChange('left', false)}
              onPointerCancel={() => onControlChange('left', false)}
              onLostPointerCapture={() => onControlChange('left', false)}
              className="flex h-16 w-16 sm:h-18 sm:w-18 items-center justify-center rounded-2xl border-2 border-cyan-400/60 bg-[#08122d]/88 text-cyan-300 active:scale-95 active:bg-cyan-500 active:text-slate-950"
            >
              <ChevronLeft className="h-9 w-9" />
            </button>
            <button
              type="button"
              aria-label="Steer Right"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onControlChange('right', true);
              }}
              onPointerUp={() => onControlChange('right', false)}
              onPointerCancel={() => onControlChange('right', false)}
              onLostPointerCapture={() => onControlChange('right', false)}
              className="flex h-16 w-16 sm:h-18 sm:w-18 items-center justify-center rounded-2xl border-2 border-cyan-400/60 bg-[#08122d]/88 text-cyan-300 active:scale-95 active:bg-cyan-500 active:text-slate-950"
            >
              <ChevronRight className="h-9 w-9" />
            </button>
          </div>

          {/* Brake & Accelerate Pedals */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Brake"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onControlChange('brake', true);
              }}
              onPointerUp={() => onControlChange('brake', false)}
              onPointerCancel={() => onControlChange('brake', false)}
              onLostPointerCapture={() => onControlChange('brake', false)}
              className="flex h-16 w-16 sm:h-18 sm:w-18 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-rose-500/60 bg-[#1a0a1a]/88 text-rose-300 active:scale-95 active:bg-rose-500 active:text-white"
            >
              <Octagon className="h-6 w-6" />
              <span className="font-hud text-[10px] font-bold uppercase">Brake</span>
            </button>
            <button
              type="button"
              aria-label="Accelerate"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onControlChange('accelerate', true);
              }}
              onPointerUp={() => onControlChange('accelerate', false)}
              onPointerCancel={() => onControlChange('accelerate', false)}
              onLostPointerCapture={() => onControlChange('accelerate', false)}
              className="flex h-16 w-20 sm:h-18 sm:w-22 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-cyan-400/70 bg-[#071a30]/92 text-cyan-300 active:scale-95 active:bg-cyan-400 active:text-slate-950"
            >
              <Zap className="h-6 w-6" />
              <span className="font-hud text-[10px] font-bold uppercase">Boost</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="text-center text-[11px] font-medium text-slate-400/85 hidden sm:block">
          A / D or ← / → Steer · W / ↑ Boost · S / ↓ Brake · C Cockpit View · Space Pause
        </div>
      )}
    </div>
  );
};
