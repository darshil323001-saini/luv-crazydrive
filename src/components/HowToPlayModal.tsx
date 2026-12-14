import React from 'react';
import { X } from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030614]/88 p-3 sm:p-4">
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-contain rounded-xl border border-cyan-500/35 bg-[#080d22] p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 sm:pb-4">
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-cyan-300">
            How To Play · Bundi Edition
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close How To Play"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-cyan-400 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-slate-200">
          <div>
            <h3 className="font-hud text-xs font-bold tracking-widest text-purple-300 uppercase">
              Mission · Balchand Para, Bundi
            </h3>
            <p className="mt-1.5 leading-relaxed text-slate-300">
              Drive LUV’s futuristic neon hypercar across the glowing Bundi highway! Dodge
              cyber vehicles, road barriers, patrol drones, and local cyclists while collecting
              energy coins, green repair cells, and sparkling 3D Diamonds.
            </p>
          </div>

          <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3.5 text-xs text-slate-200 space-y-1.5">
            <div className="font-hud font-bold tracking-wider text-amber-300 uppercase">
              Bundi Edition Features
            </div>
            <ul className="space-y-1 text-slate-300 list-disc pl-4">
              <li>
                <span className="font-semibold text-cyan-300">Rare 3D Diamonds:</span> Grab rare
                glowing diamonds for +500 bonus score, celebration bursts, and funny praise!
              </li>
              <li>
                <span className="font-semibold text-amber-300">9 Bundi Landmarks:</span> Pass
                landmarks roughly every 20 seconds from Nagpas Ganesh Ji to Chittod Road Bade Papa ka Ghar.
              </li>
              <li>
                <span className="font-semibold text-emerald-300">Difficulty Modes:</span> Starts on{' '}
                <span className="font-bold text-white">EASY</span> by default, or pick{' '}
                <span className="font-bold text-white">NORMAL</span> /{' '}
                <span className="font-bold text-white">HARD</span> on the Main Menu.
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5">
              <div className="font-hud text-xs font-bold tracking-wider text-cyan-300 uppercase">
                Desktop Controls
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                <li className="flex justify-between">
                  <span>Steer Left / Right</span>
                  <span className="font-mono-num font-bold text-white">A / D or ← / →</span>
                </li>
                <li className="flex justify-between">
                  <span>Accelerate / Boost</span>
                  <span className="font-mono-num font-bold text-white">W or ↑</span>
                </li>
                <li className="flex justify-between">
                  <span>Brake / Slow Down</span>
                  <span className="font-mono-num font-bold text-white">S or ↓</span>
                </li>
                <li className="flex justify-between">
                  <span>Switch Camera</span>
                  <span className="font-mono-num font-bold text-white">C</span>
                </li>
                <li className="flex justify-between">
                  <span>Pause Race</span>
                  <span className="font-mono-num font-bold text-white">Space / Esc</span>
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-3.5">
              <div className="font-hud text-xs font-bold tracking-wider text-cyan-300 uppercase">
                Mobile Touch
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                <li>Use LEFT / RIGHT buttons on bottom-left with your left thumb.</li>
                <li>Hold ACCEL on bottom-right for turbo acceleration.</li>
                <li>Hold BRAKE on bottom-right to slow down for tight dodges.</li>
                <li>Hold steering and ACCEL simultaneously for smooth high-speed weaving!</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-cyan-500 px-6 py-2.5 font-hud text-sm font-bold tracking-wider text-slate-950 uppercase transition-colors hover:bg-cyan-400 cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
