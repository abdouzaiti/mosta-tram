import { motion } from 'motion/react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { GraphicsQuality } from '../game/GameState';
import { useGameStore } from '../store/useGameStore';

export function SettingsModal() {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const qualities: { id: GraphicsQuality; label: string }[] = [
    { id: 'low', label: 'Battery' },
    { id: 'medium', label: 'Balanced' },
    { id: 'high', label: 'High' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-30 bg-[#07111c]/85 flex items-center justify-center p-3 sm:p-4 safe-top safe-bottom"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#0d1f33] border border-white/15 rounded-2xl p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4 sm:mb-5">
          <h2 className="font-display text-2xl font-extrabold text-white">
            Settings
          </h2>
          <button
            type="button"
            onClick={() => {
              audioManager.playButton();
              setActiveModal('none');
            }}
            aria-label="Close settings"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/15 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 sm:space-y-5">
          {/* Audio Mute */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-200">
              Master Audio
            </span>
            <button
              type="button"
              onClick={() => toggleMute()}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer ${
                settings.muted
                  ? 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
                  : 'bg-sky-500 text-slate-950'
              }`}
            >
              {settings.muted ? (
                <>
                  <VolumeX className="w-4 h-4" /> Muted
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" /> Enabled
                </>
              )}
            </button>
          </div>

          {/* Music Volume */}
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>Music Volume</span>
              <span className="font-mono-num">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) =>
                updateSettings({ musicVolume: parseFloat(e.target.value) })
              }
              className="w-full accent-sky-400 h-2 bg-white/10 rounded-lg cursor-pointer"
            />
          </div>

          {/* SFX Volume */}
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>Sound Effects</span>
              <span className="font-mono-num">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) =>
                updateSettings({ sfxVolume: parseFloat(e.target.value) })
              }
              className="w-full accent-sky-400 h-2 bg-white/10 rounded-lg cursor-pointer"
            />
          </div>

          {/* Graphics Quality */}
          <div>
            <p className="text-xs text-slate-300 mb-2">Graphics Quality</p>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#081524] rounded-xl">
              {qualities.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    audioManager.playButton();
                    updateSettings({ quality: q.id });
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    settings.quality === q.id
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Controls Summary */}
          <div className="pt-3 border-t border-white/10 text-xs text-slate-300 space-y-1.5">
            <p className="font-semibold text-white">Controls</p>
            <p>Mobile: Swipe Left/Right to change lanes · Swipe Up Jump · Swipe Down Slide · Double-Tap Hoverboard</p>
            <p>Desktop: Arrow Keys or WASD · Space Jump · H Hoverboard · Esc Pause</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
