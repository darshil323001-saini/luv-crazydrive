import React, { useState } from 'react';
import { Volume2, VolumeX, X, Play, RotateCcw, Users, Mic } from 'lucide-react';
import {
  AudioSettings,
  DialogueEntry,
  SpeakerId,
  SpeakerProfile,
  VoiceEventKey,
} from '../game/types';
import {
  DEFAULT_DIALOGUES,
  DEFAULT_SPEAKER_PROFILES,
  loadDialogueConfig,
  loadSpeakerProfiles,
  saveDialogueConfig,
  saveSpeakerProfiles,
} from '../game/dialogueConfig';

interface SoundSettingsModalProps {
  settings: AudioSettings;
  availableVoices: SpeechSynthesisVoice[];
  singleVoiceMode: boolean;
  unifiedVoiceURI: string;
  getAssignedVoiceLabel: (speakerId?: SpeakerId) => string;
  onToggleSingleVoiceMode: (enabled: boolean) => void;
  onChangeUnifiedVoice: (voiceURI: string) => void;
  onUpdateSettings: (partial: Partial<AudioSettings>) => void;
  onPreviewVoice: (key: VoiceEventKey) => void;
  onReloadDialogues: () => void;
  onClose: () => void;
}

export const SoundSettingsModal: React.FC<SoundSettingsModalProps> = ({
  settings,
  availableVoices,
  singleVoiceMode,
  unifiedVoiceURI,
  getAssignedVoiceLabel,
  onToggleSingleVoiceMode,
  onChangeUnifiedVoice,
  onUpdateSettings,
  onPreviewVoice,
  onReloadDialogues,
  onClose,
}) => {
  const [dialogues, setDialogues] = useState<Record<VoiceEventKey, DialogueEntry>>(() =>
    loadDialogueConfig()
  );
  const [speakers, setSpeakers] = useState<Record<SpeakerId, SpeakerProfile>>(() =>
    loadSpeakerProfiles()
  );
  const [showDialogueEditor, setShowDialogueEditor] = useState(false);
  const [showSpeakerEditor, setShowSpeakerEditor] = useState(false);

  const handleDialogueChange = (
    key: VoiceEventKey,
    field: 'text' | 'audioUrl',
    value: string
  ) => {
    const updated = {
      ...dialogues,
      [key]: {
        ...dialogues[key],
        [field]: value,
      },
    };
    setDialogues(updated);
    saveDialogueConfig(updated);
    onReloadDialogues();
  };

  const handleSpeakerVoiceChange = (speakerId: SpeakerId, voiceURI: string) => {
    const updated: Record<SpeakerId, SpeakerProfile> = {
      ...speakers,
      [speakerId]: {
        ...speakers[speakerId],
        preferredVoiceURI: voiceURI || undefined,
      },
    };
    setSpeakers(updated);
    saveSpeakerProfiles(updated);
    onReloadDialogues();
  };

  const handleResetSpeakers = () => {
    setSpeakers(DEFAULT_SPEAKER_PROFILES);
    saveSpeakerProfiles(DEFAULT_SPEAKER_PROFILES);
    onReloadDialogues();
  };

  const handleResetDialogues = () => {
    setDialogues(DEFAULT_DIALOGUES);
    saveDialogueConfig(DEFAULT_DIALOGUES);
    onReloadDialogues();
  };

  const sliders: Array<{ label: string; key: keyof Omit<AudioSettings, 'muted'> }> = [
    { label: 'Master Volume', key: 'masterVolume' },
    { label: 'Racing Music', key: 'musicVolume' },
    { label: 'Engine & SFX', key: 'sfxVolume' },
    { label: 'Hindi Voices', key: 'voiceVolume' },
  ];

  const sortedVoices = [...availableVoices].sort((a, b) => {
    const score = (v: SpeechSynthesisVoice) => {
      const lang = v.lang.toLowerCase();
      if (lang.startsWith('hi')) return 0;
      if (lang === 'en-in') return 1;
      return 2;
    };
    const diff = score(a) - score(b);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030614]/88 p-3 sm:p-4">
      <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-xl border border-cyan-500/35 bg-[#080d22] p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 sm:pb-4">
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-cyan-300">
            Sound & Voice Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sound Settings"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:border-cyan-400 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Mute toggle row */}
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/75 px-4 py-3">
            <div className="flex items-center gap-3">
              {settings.muted ? (
                <VolumeX className="h-5 w-5 text-rose-400" />
              ) : (
                <Volume2 className="h-5 w-5 text-cyan-400" />
              )}
              <div>
                <div className="text-sm font-semibold text-white">Audio Output</div>
                <div className="text-xs text-slate-400">
                  {settings.muted
                    ? 'All game audio muted'
                    : 'Engine, music & Hindi voices active'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ muted: !settings.muted })}
              className={`rounded-lg px-4 py-2 text-xs font-bold tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap ${
                settings.muted
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
              }`}
            >
              {settings.muted ? 'Unmute' : 'Mute All'}
            </button>
          </div>

          {/* Volume sliders */}
          <div className="space-y-4">
            {sliders.map((s) => {
              const pct = Math.round(settings[s.key] * 100);
              return (
                <div key={s.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-200">{s.label}</span>
                    <span className="font-mono-num text-xs font-bold text-cyan-300">
                      {pct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={pct}
                    onChange={(e) =>
                      onUpdateSettings({ [s.key]: Number(e.target.value) / 100 })
                    }
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
                  />
                </div>
              );
            })}
          </div>

          {/* Voice Mode: Multi-Character Cast vs Single Unified Voice */}
          <div className="border-t border-slate-800 pt-4 space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/75 px-4 py-3">
              <div className="flex items-center gap-3">
                <Mic className="h-4 w-4 text-cyan-300" />
                <div>
                  <div className="text-sm font-semibold text-white">
                    Single Voice Mode
                  </div>
                  <div className="text-xs text-slate-400">
                    {singleVoiceMode
                      ? 'All dialogues speak in one unified voice'
                      : 'Distinct male & female character voices active'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleSingleVoiceMode(!singleVoiceMode)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap ${
                  singleVoiceMode
                    ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                    : 'border border-slate-600 bg-slate-800 text-slate-200 hover:border-cyan-400'
                }`}
              >
                {singleVoiceMode ? 'Same Voice ON' : 'Multi-Voice'}
              </button>
            </div>

            {singleVoiceMode ? (
              <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-300">
                    Active Voice: {getAssignedVoiceLabel()}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPreviewVoice('commentary_0')}
                    className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-2.5 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/30 cursor-pointer"
                  >
                    <Play className="h-3 w-3" />
                    Test
                  </button>
                </div>
                {sortedVoices.length > 0 && (
                  <select
                    value={unifiedVoiceURI}
                    onChange={(e) => onChangeUnifiedVoice(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="">Auto (Best Hindi Voice)</option>
                    {sortedVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-amber-300" />
                    <div>
                      <div className="text-sm font-semibold text-white">
                        Character Voice Cast (6 Voices)
                      </div>
                      <div className="text-xs text-slate-400">
                        Distinct male & female voices for LUV, passengers, cyclist & Bundi guides
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSpeakerEditor((v) => !v)}
                    className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-1.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-900/50 cursor-pointer whitespace-nowrap"
                  >
                    {showSpeakerEditor ? 'Hide Cast' : 'Configure Cast'}
                  </button>
                </div>

                {showSpeakerEditor && (
                  <div className="mt-4 space-y-2.5">
                    {(Object.keys(speakers) as SpeakerId[]).map((id) => {
                      const profile = speakers[id];
                      return (
                        <div
                          key={id}
                          className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-cyan-300">
                              {profile.name}{' '}
                              <span className="text-[10px] font-medium text-slate-400 uppercase">
                                ({profile.gender})
                              </span>
                            </span>
                            <span className="text-[11px] text-amber-300 truncate max-w-[220px]">
                              {getAssignedVoiceLabel(id)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400">{profile.description}</div>
                          {sortedVoices.length > 0 && (
                            <select
                              value={profile.preferredVoiceURI || ''}
                              onChange={(e) => handleSpeakerVoiceChange(id, e.target.value)}
                              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                            >
                              <option value="">Auto (Best Matched Hindi Voice)</option>
                              {sortedVoices.map((v) => (
                                <option key={v.voiceURI} value={v.voiceURI}>
                                  {v.name} ({v.lang})
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleResetSpeakers}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Cast Voices
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Configurable Hindi Voice Lines */}
          <div className="border-t border-slate-800 pt-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-white">
                  Hindi Voice Dialogues ({Object.keys(dialogues).length} Lines)
                </div>
                <div className="text-xs text-slate-400">
                  Preview lines or customize text / audio clip URLs
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDialogueEditor((v) => !v)}
                className="rounded-lg border border-cyan-500/40 bg-cyan-950/50 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-900/60 cursor-pointer whitespace-nowrap"
              >
                {showDialogueEditor ? 'Hide Lines' : 'Customize Lines'}
              </button>
            </div>

            {showDialogueEditor && (
              <div className="mt-4 space-y-3">
                {(Object.keys(dialogues) as VoiceEventKey[]).map((key) => {
                  const entry = dialogues[key];
                  const speakerName = speakers[entry.speaker]?.name || 'LUV';
                  return (
                    <div
                      key={key}
                      className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-purple-300">
                            {entry.label}
                          </span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                            {speakerName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onPreviewVoice(key)}
                          className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-2.5 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/30 cursor-pointer whitespace-nowrap"
                        >
                          <Play className="h-3 w-3" />
                          Test
                        </button>
                      </div>
                      <input
                        type="text"
                        value={entry.text}
                        onChange={(e) => handleDialogueChange(key, 'text', e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                        placeholder="Hindi dialogue text"
                      />
                      <input
                        type="text"
                        value={entry.audioUrl || ''}
                        onChange={(e) => handleDialogueChange(key, 'audioUrl', e.target.value)}
                        className="w-full rounded border border-slate-800 bg-slate-950 px-2.5 py-1 text-xs text-slate-300 focus:border-cyan-400 focus:outline-none"
                        placeholder="Optional custom audio clip URL (.mp3/.wav)"
                      />
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={handleResetDialogues}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Default Lines
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-cyan-500 px-6 py-2.5 font-hud text-sm font-bold tracking-wider text-slate-950 uppercase transition-colors hover:bg-cyan-400 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
