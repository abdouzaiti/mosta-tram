import { motion } from 'motion/react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { ZONES } from '../game/GameState';
import { useGameStore } from '../store/useGameStore';

export function GameOver() {
  const score = useGameStore((s) => s.score);
  const runCoins = useGameStore((s) => s.runCoins);
  const distance = useGameStore((s) => s.distance);
  const bestScore = useGameStore((s) => s.bestScore);
  const isNewRecord = useGameStore((s) => s.isNewRecord);
  const currentZone = useGameStore((s) => s.currentZone);
  const startRun = useGameStore((s) => s.startRun);
  const setPhase = useGameStore((s) => s.setPhase);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-20 bg-[#07111c]/82 flex items-center justify-center p-3 sm:p-4 safe-top safe-bottom"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#0d1f33] border border-white/15 rounded-2xl p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-3.5 sm:mb-4">
          <div>
            <p className="text-xs font-medium text-sky-300">
              {ZONES[currentZone].name}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-none mt-1">
              Run Complete
            </h2>
          </div>
          {isNewRecord && (
            <span className="text-xs font-bold text-amber-300 bg-amber-500/20 border border-amber-400/40 rounded-lg px-2.5 py-1 shrink-0">
              New Best
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mb-4 sm:mb-6">
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 sm:p-3.5">
            <p className="text-xs text-slate-400">Final Score</p>
            <p className="font-mono-num text-xl sm:text-2xl font-bold text-white mt-0.5">
              {score.toLocaleString()}
            </p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 sm:p-3.5">
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-400" /> Best Score
            </p>
            <p className="font-mono-num text-xl sm:text-2xl font-bold text-amber-300 mt-0.5">
              {bestScore.toLocaleString()}
            </p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 sm:p-3.5">
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <img src="/coin.png" alt="Coin" className="w-4 h-4 object-contain shrink-0" /> Coins Collected
            </p>
            <p className="font-mono-num text-lg sm:text-xl font-bold text-amber-300 mt-0.5">
              +{runCoins.toLocaleString()}
            </p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 sm:p-3.5">
            <p className="text-xs text-slate-400">Distance</p>
            <p className="font-mono-num text-lg sm:text-xl font-bold text-white mt-0.5">
              {distance.toLocaleString()}m
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              audioManager.playButton();
              setPhase('menu');
            }}
            className="min-h-[44px] sm:min-h-[48px] px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.playButton();
              startRun();
            }}
            className="min-h-[44px] sm:min-h-[48px] px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Run Again</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
