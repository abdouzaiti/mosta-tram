import { motion } from 'motion/react';
import { Home, Play, RotateCcw, Settings } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { useGameStore } from '../store/useGameStore';

export function PauseMenu() {
  const score = useGameStore((s) => s.score);
  const distance = useGameStore((s) => s.distance);
  const resumeRun = useGameStore((s) => s.resumeRun);
  const startRun = useGameStore((s) => s.startRun);
  const setPhase = useGameStore((s) => s.setPhase);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-20 bg-[#07111c]/80 flex items-center justify-center p-3 sm:p-4 safe-top safe-bottom"
    >
      <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-[#0d1f33] border border-white/15 rounded-2xl p-4 sm:p-6 shadow-2xl">
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-wide mb-1">
          Run Paused
        </h2>
        <p className="text-xs text-slate-300 mb-4 sm:mb-5 font-mono-num">
          Score {score.toLocaleString()} · {distance}m
        </p>

        <div className="flex flex-col gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              audioManager.playButton();
              resumeRun();
            }}
            className="min-h-[44px] sm:min-h-[48px] px-5 py-2.5 sm:py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.playButton();
              startRun();
            }}
            className="min-h-[44px] sm:min-h-[46px] px-5 py-2 sm:py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Run</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.playButton();
              setActiveModal('settings');
            }}
            className="min-h-[44px] sm:min-h-[46px] px-5 py-2 sm:py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.playButton();
              setPhase('menu');
            }}
            className="min-h-[44px] sm:min-h-[46px] px-5 py-2 sm:py-2.5 rounded-xl bg-transparent hover:bg-white/10 border border-white/15 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
