import React, { useEffect, useRef, useState } from 'react';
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
  RotateCw,
  X,
} from 'lucide-react';
import { ControlState, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  showPortraitTip?: boolean;
  onDismissPortraitTip?: () => void;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onOpenSoundSettings: () => void;
  onTogglePause: () => void;
  onToggleCamera: () => void;
  onControlChange: (key: keyof ControlState, pressed: boolean) => void;
}

const DIFFICULTY_BADGE_STYLES = {
  easy: 'border-emerald-400/50 bg-emerald-950/75 text-emerald-300',
  normal: 'border-purple-400/50 bg-purple-950/75 text-purple-300',
  hard: 'border-amber-400/55 bg-rose-950/75 text-amber-300',
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  showTouchControls,
  showPortraitTip = false,
  onDismissPortraitTip,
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

  // Multi-touch pointer tracking per control so simultaneous steering + boost never stick
  const pointersRef = useRef<Record<keyof ControlState, Set<number>>>({
    left: new Set(),
    right: new Set(),
    accelerate: new Set(),
    brake: new Set(),
  });
  const [pressed, setPressed] = useState<ControlState>({
    left: false,
    right: false,
    accelerate: false,
    brake: false,
  });

  const releaseAllTouchControls = () => {
    (['left', 'right', 'accelerate', 'brake'] as Array<keyof ControlState>).forEach((k) => {
      pointersRef.current[k].clear();
      onControlChange(k, false);
    });
    setPressed({ left: false, right: false, accelerate: false, brake: false });
  };

  useEffect(() => {
    if (hud.phase !== 'playing' || !showTouchControls) {
      releaseAllTouchControls();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hud.phase, showTouchControls]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) releaseAllTouchControls();
    };
    window.addEventListener('blur', releaseAllTouchControls);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', releaseAllTouchControls);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseAllTouchControls();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bindTouchHandlers = (key: keyof ControlState) => ({
    onContextMenu: (e: React.SyntheticEvent) => e.preventDefault(),
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      pointersRef.current[key].add(e.pointerId);
      onControlChange(key, true);
      setPressed((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      pointersRef.current[key].delete(e.pointerId);
      if (pointersRef.current[key].size === 0) {
        onControlChange(key, false);
        setPressed((prev) => (!prev[key] ? prev : { ...prev, [key]: false }));
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      pointersRef.current[key].delete(e.pointerId);
      if (pointersRef.current[key].size === 0) {
        onControlChange(key, false);
        setPressed((prev) => (!prev[key] ? prev : { ...prev, [key]: false }));
      }
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => {
      pointersRef.current[key].delete(e.pointerId);
      if (pointersRef.current[key].size === 0) {
        onControlChange(key, false);
        setPressed((prev) => (!prev[key] ? prev : { ...prev, [key]: false }));
      }
    },
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between pt-[max(0.35rem,env(safe-area-inset-top))] pb-[max(0.6rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:p-5">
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

      {/* TOP SECTION: Compact Top Bar + Optional Portrait Tip */}
      <div className="flex flex-col gap-1">
        {/* TOP BAR HUD */}
        <div className="flex items-start justify-between gap-1.5 sm:gap-3">
          {/* Top-Left: Compact Driver LUV + Health + Coins/Diamonds + Landmark Slot */}
          <div className="pointer-events-auto min-w-[122px] max-w-[43vw] sm:max-w-none sm:min-w-[244px] rounded-lg sm:rounded-xl border border-cyan-500/35 bg-[#060b1d]/88 px-2 py-1 sm:px-3.5 sm:py-2.5 shadow-lg">
            <div className="flex items-center justify-between gap-1.5 sm:gap-3">
              <div className="flex items-center gap-1 sm:gap-2">
                <div>
                  <div className="font-hud text-[7px] sm:text-[10px] font-semibold tracking-widest text-cyan-300 uppercase leading-none">
                    Driver
                  </div>
                  <div className="font-display text-xs sm:text-lg font-extrabold tracking-wider text-white leading-tight">
                    LUV
                  </div>
                </div>
                <span
                  className={`rounded border px-1 sm:px-1.5 py-0 sm:py-0.5 font-hud text-[7px] sm:text-[9px] font-bold tracking-wider uppercase ${
                    DIFFICULTY_BADGE_STYLES[hud.difficulty]
                  }`}
                >
                  {hud.difficulty}
                </span>
              </div>

              <div className="text-right">
                <div className="font-hud text-[7px] sm:text-[10px] font-semibold tracking-widest text-slate-400 uppercase leading-none">
                  Hull
                </div>
                <div
                  className={`font-mono-num text-[10px] sm:text-sm font-bold leading-tight ${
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

            <div className="mt-0.5 sm:mt-1.5 h-1 sm:h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-150 ${healthBarColor}`}
                style={{ width: `${healthPct}%` }}
              />
            </div>

            <div className="mt-1 sm:mt-2 flex items-center justify-between gap-1 sm:gap-2 text-[9px] sm:text-[11px] font-mono-num">
              <span className="text-amber-300 font-semibold">Coins: {hud.coins}</span>
              <span className="inline-flex items-center gap-0.5 sm:gap-1 font-bold text-cyan-300">
                <Gem className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-cyan-300" />
                {hud.diamonds}
              </span>
              {hud.combo > 1 && (
                <span className="font-bold text-amber-300">x{Math.min(hud.combo, 5)}</span>
              )}
            </div>

            {/* Landmark Display Inside Left Card (Highlights on New Landmark on Mobile) */}
            <div
              key={hud.locationNotification ? hud.locationNotification.id : 'current-loc'}
              className={`mt-1 sm:mt-1.5 flex items-start gap-1 sm:gap-1.5 border-t pt-1 sm:pt-1.5 text-[9px] sm:text-[11px] transition-colors ${
                hud.locationNotification
                  ? 'animate-location-toast rounded border border-amber-400/75 bg-amber-500/18 px-1 py-0.5 md:border-0 md:border-t md:border-slate-800/90 md:bg-transparent md:px-0 md:py-0 md:pt-1.5'
                  : 'border-slate-800/90'
              }`}
            >
              <MapPin
                className={`mt-0.5 h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 shrink-0 ${
                  hud.locationNotification ? 'animate-pin-float text-amber-300' : 'text-amber-400'
                }`}
              />
              <span
                className={`font-semibold max-w-[130px] sm:max-w-[210px] ${
                  hud.locationNotification
                    ? 'whitespace-normal leading-snug text-amber-300 font-bold md:truncate md:text-amber-200'
                    : 'truncate text-amber-200'
                }`}
              >
                {hud.locationNotification
                  ? hud.locationNotification.landmarkName
                  : hud.currentLocation}
              </span>
            </div>
          </div>

          {/* Desktop Center: Landmark Notification Only (Dialogues are Voice-Only) */}
          <div className="hidden md:flex flex-1 flex-col items-center gap-1.5 px-2">
            {hud.locationNotification && (
              <div
                key={hud.locationNotification.id}
                className="animate-location-toast pointer-events-none flex items-center gap-3 rounded-xl border border-amber-400/70 bg-[#070d24]/95 px-4 py-2.5 shadow-[0_0_24px_rgba(251,191,36,0.28),0_0_14px_rgba(34,211,238,0.2)]"
              >
                <div className="animate-pin-float flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/60 bg-amber-500/15 text-amber-300">
                  <MapPin className="h-4.5 w-4.5" />
                </div>
                <div className="text-left">
                  <div className="font-hud text-[9px] font-bold tracking-[0.2em] text-cyan-300 uppercase">
                    LOCATION DISCOVERED
                  </div>
                  <div className="text-base font-extrabold text-amber-300 leading-tight">
                    {hud.locationNotification.landmarkName}
                  </div>
                  <div className="font-hud text-[9px] font-semibold tracking-wider text-slate-300 uppercase">
                    {hud.locationNotification.region}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Top-Right: Compact Telemetry + Smaller Action Icons on Mobile */}
          <div className="pointer-events-auto flex flex-col items-end gap-1 sm:gap-2">
            <div className="flex items-center gap-1.5 sm:gap-4 rounded-lg sm:rounded-xl border border-purple-500/35 bg-[#060b1d]/88 px-2 py-1 sm:px-3.5 sm:py-2.5 shadow-lg">
              <div className="text-right">
                <div className="font-hud text-[7px] sm:text-[10px] font-semibold tracking-widest text-purple-300 uppercase leading-none">
                  Score
                </div>
                <div className="font-mono-num text-[10px] sm:text-xl font-bold text-white leading-tight">
                  {hud.score.toLocaleString()}
                </div>
              </div>

              <div className="h-4 sm:h-7 w-px bg-slate-800" />

              <div className="text-right">
                <div className="font-hud text-[7px] sm:text-[10px] font-semibold tracking-widest text-slate-400 uppercase leading-none">
                  Dist
                </div>
                <div className="font-mono-num text-[10px] sm:text-base font-bold text-slate-100 leading-tight">
                  {hud.distanceMeters}m
                </div>
              </div>

              <div className="h-4 sm:h-7 w-px bg-slate-800" />

              <div className="text-right">
                <div className="font-hud text-[7px] sm:text-[10px] font-semibold tracking-widest text-cyan-300 uppercase leading-none">
                  Speed
                </div>
                <div className="font-mono-num text-[10px] sm:text-xl font-extrabold text-cyan-300 leading-tight">
                  {hud.speedKmh}{' '}
                  <span className="text-[7px] sm:text-[10px] font-semibold text-slate-400">KM/H</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2">
              <button
                type="button"
                onClick={onToggleCamera}
                title="Switch Camera (C)"
                aria-label="Switch Camera"
                className="flex h-7 min-w-[28px] sm:h-10 sm:min-w-[40px] items-center justify-center gap-1.5 rounded-md sm:rounded-lg border border-slate-700 bg-[#080f28]/90 px-1.5 sm:px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400 hover:text-white active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-cyan-300" />
                <span className="hidden sm:inline">
                  {hud.cameraMode === 'cockpit' ? 'Cockpit' : 'Chase'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleTouchControls}
                title="Toggle On-Screen Touch Controls"
                aria-label="Toggle Touch Controls"
                className={`flex h-7 w-7 sm:h-10 sm:w-10 items-center justify-center rounded-md sm:rounded-lg border transition-colors active:scale-95 cursor-pointer ${
                  showTouchControls
                    ? 'border-cyan-400 bg-cyan-950/85 text-cyan-300'
                    : 'border-slate-700 bg-[#080f28]/90 text-slate-300 hover:border-cyan-400 hover:text-white'
                }`}
              >
                <Gamepad2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={onOpenSoundSettings}
                title="Sound & Voice Settings"
                aria-label="Sound Settings"
                className="flex h-7 w-7 sm:h-10 sm:w-10 items-center justify-center rounded-md sm:rounded-lg border border-slate-700 bg-[#080f28]/90 text-slate-200 transition-colors hover:border-purple-400 hover:text-white active:scale-95 cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-purple-300" />
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                title={muted ? 'Unmute Sound' : 'Mute Sound'}
                aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
                className="flex h-7 w-7 sm:h-10 sm:w-10 items-center justify-center rounded-md sm:rounded-lg border border-slate-700 bg-[#080f28]/90 text-slate-200 transition-colors hover:border-cyan-400 hover:text-white active:scale-95 cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-cyan-300" />
                )}
              </button>

              <button
                type="button"
                onClick={onTogglePause}
                title="Pause Race (Space)"
                aria-label="Pause Race"
                className="flex h-7 min-w-[30px] sm:h-10 sm:min-w-[44px] items-center justify-center gap-1.5 rounded-md sm:rounded-lg border border-cyan-500/45 bg-[#081330]/92 px-1.5 sm:px-3 text-xs font-bold text-slate-100 transition-colors hover:border-cyan-400 hover:text-white active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-purple-300" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Portrait Orientation Suggestion (Slim, Non-Overlapping) */}
        {showPortraitTip && (
          <div className="md:hidden mx-auto pointer-events-auto flex w-full max-w-xs items-center justify-between gap-2 rounded-lg border border-cyan-400/50 bg-[#070f28]/90 px-2 py-1 shadow-lg">
            <div className="flex items-center gap-1.5">
              <RotateCw className="h-3 w-3 shrink-0 text-cyan-300" />
              <span className="text-[10px] font-bold text-white leading-tight">
                बेहतर गेमिंग के लिए फोन घुमाएँ — घुमाकर खेलने से गेमप्ले और अच्छा होगा।
              </span>
            </div>
            {onDismissPortraitTip && (
              <button
                type="button"
                onClick={onDismissPortraitTip}
                aria-label="Dismiss rotation tip"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400 hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}

        {/* Floating Diamond +SCORE Celebration Notice (Compact & Pinned High) */}
        {hud.floatingScoreNotice && hud.phase === 'playing' && (
          <div
            key={hud.floatingScoreNotice.id}
            className="animate-score-pop pointer-events-none mx-auto flex items-center gap-1 rounded-lg border border-cyan-300/70 bg-[#07152f]/90 px-2.5 py-0.5 sm:px-3 sm:py-1 shadow-[0_0_16px_rgba(34,211,238,0.38)]"
          >
            <Gem className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-amber-300" />
            <span className="font-display text-[10px] sm:text-sm font-black tracking-wider text-amber-300">
              {hud.floatingScoreNotice.text}
            </span>
          </div>
        )}
      </div>

      {/* Starting Countdown / Seatbelt Cue */}
      {hud.phase === 'starting' && (
        <div className="mx-auto my-auto text-center px-3">
          <div className="rounded-2xl border border-cyan-400/50 bg-[#070d24]/92 px-5 py-3.5 sm:px-7 sm:py-4 shadow-2xl">
            <div className="font-hud text-[10px] sm:text-xs font-bold tracking-[0.22em] text-amber-300 uppercase">
              Balchand Para · Bundi, Rajasthan
            </div>
            <div className="mt-1 font-display text-xl sm:text-3xl font-black tracking-wider text-cyan-300">
              ENGINES ONLINE
            </div>
            <div className="mt-1 text-sm sm:text-lg font-bold text-white">
              LUV, सीट बेल्ट लगा लो!
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM TOUCH CONTROLS (Mobile + Tablets + Optional Desktop Toggle) */}
      {showTouchControls && hud.phase === 'playing' ? (
        <div className="pointer-events-auto flex items-end justify-between gap-3 px-1 pb-0.5 sm:px-2">
          {/* Left Side: Large Thumb-Friendly LEFT & RIGHT Steering Buttons */}
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <button
              type="button"
              aria-label="Steer Left"
              {...bindTouchHandlers('left')}
              className={`touch-none select-none flex h-[4.5rem] w-[4.5rem] sm:h-20 sm:w-20 flex-col items-center justify-center rounded-2xl border-2 transition-transform duration-75 cursor-pointer ${
                pressed.left
                  ? 'scale-92 border-cyan-200 bg-cyan-400/90 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.65)]'
                  : 'border-cyan-400/75 bg-[#061028]/78 text-cyan-300 shadow-[0_0_16px_rgba(0,229,255,0.22)]'
              }`}
            >
              <ChevronLeft className="h-8 w-8 sm:h-9 sm:w-9" />
              <span className="font-hud text-[9px] sm:text-[10px] font-extrabold tracking-wider uppercase">
                Left
              </span>
            </button>
            <button
              type="button"
              aria-label="Steer Right"
              {...bindTouchHandlers('right')}
              className={`touch-none select-none flex h-[4.5rem] w-[4.5rem] sm:h-20 sm:w-20 flex-col items-center justify-center rounded-2xl border-2 transition-transform duration-75 cursor-pointer ${
                pressed.right
                  ? 'scale-92 border-cyan-200 bg-cyan-400/90 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.65)]'
                  : 'border-cyan-400/75 bg-[#061028]/78 text-cyan-300 shadow-[0_0_16px_rgba(0,229,255,0.22)]'
              }`}
            >
              <ChevronRight className="h-8 w-8 sm:h-9 sm:w-9" />
              <span className="font-hud text-[9px] sm:text-[10px] font-extrabold tracking-wider uppercase">
                Right
              </span>
            </button>
          </div>

          {/* Right Side: Large Thumb-Friendly BRAKE & ACCELERATE Pedals */}
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <button
              type="button"
              aria-label="Brake"
              {...bindTouchHandlers('brake')}
              className={`touch-none select-none flex h-[4.5rem] w-[4.5rem] sm:h-20 sm:w-20 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 transition-transform duration-75 cursor-pointer ${
                pressed.brake
                  ? 'scale-92 border-rose-200 bg-rose-500 text-white shadow-[0_0_24px_rgba(244,63,94,0.65)]'
                  : 'border-rose-400/75 bg-[#1b091e]/78 text-rose-300 shadow-[0_0_16px_rgba(244,63,94,0.2)]'
              }`}
            >
              <Octagon className="h-6 w-6 sm:h-7 sm:w-7" />
              <span className="font-hud text-[9px] sm:text-[10px] font-extrabold tracking-wider uppercase">
                Brake
              </span>
            </button>
            <button
              type="button"
              aria-label="Accelerate"
              {...bindTouchHandlers('accelerate')}
              className={`touch-none select-none flex h-[4.5rem] w-[5.25rem] sm:h-20 sm:w-24 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 transition-transform duration-75 cursor-pointer ${
                pressed.accelerate
                  ? 'scale-92 border-cyan-100 bg-cyan-400 text-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.75)]'
                  : 'border-cyan-400/85 bg-[#061830]/82 text-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.28)]'
              }`}
            >
              <Zap className="h-6 w-6 sm:h-7 sm:w-7" />
              <span className="font-hud text-[9px] sm:text-[10px] font-extrabold tracking-wider uppercase">
                Accel
              </span>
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
