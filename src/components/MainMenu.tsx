import { motion } from 'motion/react';
import {
  Play,
  RotateCcw,
  Settings,
  ShoppingBag,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { CHARACTERS } from '../game/GameState';
import { useGameStore } from '../store/useGameStore';

export function MainMenu() {
  const bestScore = useGameStore((s) => s.bestScore);
  const totalCoins = useGameStore((s) => s.totalCoins);
  const selectedCharacter = useGameStore((s) => s.selectedCharacter);
  const muted = useGameStore((s) => s.settings.muted);
  const startRun = useGameStore((s) => s.startRun);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const toggleMute = useGameStore((s) => s.toggleMute);

  const runner =
    CHARACTERS.find((c) => c.id === selectedCharacter) || CHARACTERS[0];

  const handlePlay = () => {
    audioManager.unlock();
    audioManager.playButton();
    audioManager.startMusic();
    startRun();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-6 safe-top safe-bottom"
    >
      {/* Top Bar: Stats + Audio/Settings */}
      <header className="flex items-center justify-between gap-2 sm:gap-4 pointer-events-auto">
        <div className="flex items-center gap-2.5 sm:gap-4 bg-[#0b1929]/85 border border-white/15 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 min-h-[40px] sm:min-h-[44px] flex-wrap">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-[11px] sm:text-xs text-slate-300">Best</span>
            <span className="font-mono-num text-xs sm:text-sm font-bold text-white">
              {bestScore.toLocaleString()}
            </span>
          </div>
          <span className="text-white/25" aria-hidden="true">
            /
          </span>
          <div className="flex items-center gap-1.5">
            <img src="/coin.png" alt="Coin" className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0" />
            <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-300">
              {totalCoins.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              audioManager.unlock();
              toggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded-xl bg-[#0b1929]/85 border border-white/15 text-slate-100 hover:bg-[#132942] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              audioManager.unlock();
              audioManager.playButton();
              setActiveModal('settings');
            }}
            aria-label="Open settings"
            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded-xl bg-[#0b1929]/85 border border-white/15 text-slate-100 hover:bg-[#132942] transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </header>

      {/* Center 360 Camera View Hint */}
      <div className="w-full flex justify-center pb-1 pointer-events-none">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="flex items-center gap-2 bg-[#0b1929]/75 backdrop-blur-md border border-white/15 px-3.5 py-1.5 rounded-full text-slate-200 text-xs font-medium shadow-lg"
        >
          <RotateCcw className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>Faites glisser pour tourner la vue 360°</span>
        </motion.div>
      </div>

      {/* Bottom Dock: Title + Runner Info + Primary Actions */}
      <div className="w-full max-w-xl mx-auto flex flex-col gap-2 sm:gap-3 pointer-events-auto">
        <div className="bg-[#0b1929]/88 border border-white/15 rounded-2xl p-3.5 sm:p-5 shadow-2xl">
          <div className="flex items-end justify-between gap-3 mb-3 sm:mb-4">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium tracking-wider text-sky-300 uppercase mb-0.5 sm:mb-1">
                Mostaganem · Algeria
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold italic tracking-tight text-white leading-none">
                MOSTA <span className="text-sky-400">RUSH</span>
              </h1>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] sm:text-xs text-slate-400">Runner</p>
              <p className="text-xs sm:text-sm font-semibold text-white whitespace-nowrap">
                {runner.name}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-3 gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={handlePlay}
              className="col-span-3 sm:col-span-2 min-h-[46px] sm:min-h-[52px] px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-[0.98] text-slate-950 font-extrabold text-base sm:text-lg tracking-wide flex items-center justify-center gap-2 sm:gap-2.5 transition-all cursor-pointer shadow-lg shadow-sky-500/25"
            >
              <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
              <span>Play Run</span>
            </button>
            <button
              type="button"
              onClick={() => {
                audioManager.unlock();
                audioManager.playButton();
                setActiveModal('shop');
              }}
              className="col-span-2 sm:col-span-1 min-h-[46px] sm:min-h-[52px] px-3 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="sm:hidden">Shop</span>
              <span className="hidden sm:inline">Runners & Shop</span>
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
