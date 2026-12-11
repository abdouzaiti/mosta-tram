import {
  Magnet,
  Pause,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { PowerUpType, ZONES } from '../game/GameState';
import { useGameStore } from '../store/useGameStore';

interface GameHUDProps {
  onActivateHoverboard: () => void;
}

const POWER_LABELS: Record<PowerUpType, { label: string; color: string }> = {
  magnet: { label: 'Izem Hamra', color: 'bg-red-500' },
  shield: { label: 'Izem Mojito', color: 'bg-emerald-400' },
  boost: { label: 'Izem Bayda', color: 'bg-sky-400' },
  multiplier: { label: 'Izem Kahla (2x)', color: 'bg-amber-400' },
  hoverboard: { label: 'Hoverboard', color: 'bg-violet-400' },
};

function PowerIcon({ type }: { type: PowerUpType }) {
  switch (type) {
    case 'magnet':
      return <Magnet className="w-4 h-4 text-red-400" />;
    case 'shield':
      return <Shield className="w-4 h-4 text-emerald-400" />;
    case 'boost':
      return <Zap className="w-4 h-4 text-sky-400" />;
    case 'multiplier':
      return <Sparkles className="w-4 h-4 text-amber-400" />;
    case 'hoverboard':
      return <Zap className="w-4 h-4 text-violet-400" />;
  }
}

export function GameHUD({ onActivateHoverboard }: GameHUDProps) {
  const score = useGameStore((s) => s.score);
  const runCoins = useGameStore((s) => s.runCoins);
  const distance = useGameStore((s) => s.distance);
  const multiplier = useGameStore((s) => s.multiplier);
  const currentZone = useGameStore((s) => s.currentZone);
  const activePowerUps = useGameStore((s) => s.activePowerUps);
  const hoverboardCharges = useGameStore((s) => s.hoverboardCharges);
  const muted = useGameStore((s) => s.settings.muted);
  const pauseRun = useGameStore((s) => s.pauseRun);
  const toggleMute = useGameStore((s) => s.toggleMute);

  const zoneMeta = ZONES[currentZone];
  const isBoardActive = activePowerUps.some((p) => p.type === 'hoverboard');

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-5 safe-top safe-bottom">
      {/* Top Row: Score / District on left, Coins / Pause on right */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="bg-[#0b1929]/85 border border-white/15 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 min-w-0">
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="font-mono-num text-xl sm:text-3xl font-bold text-white leading-none">
              {score.toLocaleString()}
            </span>
            {multiplier > 1 && (
              <span className="text-[11px] sm:text-xs font-bold text-amber-300 bg-amber-500/20 border border-amber-500/30 px-1.5 py-0.5 rounded">
                {multiplier}x Izem Kahla
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-300">
            <span className="font-medium text-sky-300 truncate">{zoneMeta.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num shrink-0">{distance}m</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          <div className="bg-[#0b1929]/85 border border-white/15 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 flex items-center gap-1.5 sm:gap-2 min-h-[40px] sm:min-h-[44px]">
            <img src="/coin.png" alt="Coin" className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0" />
            <span className="font-mono-num text-sm sm:text-base font-bold text-amber-300">
              {runCoins.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={() => toggleMute()}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded-xl bg-[#0b1929]/85 border border-white/15 text-slate-100 hover:bg-[#132942] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.playButton();
              pauseRun();
            }}
            aria-label="Pause game"
            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded-xl bg-[#0b1929]/85 border border-white/15 text-white hover:bg-[#132942] cursor-pointer"
          >
            <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Active Power-Ups + Hoverboard Action */}
      <div className="flex items-end justify-between gap-2 sm:gap-3">
        <div className="flex flex-col gap-1.5 sm:gap-2 max-w-[155px] sm:max-w-[200px]">
          {activePowerUps.map((p) => {
            const pct = Math.max(0, Math.min(100, (p.remaining / p.duration) * 100));
            const meta = POWER_LABELS[p.type];
            return (
              <div
                key={p.type}
                className="bg-[#0b1929]/88 border border-white/15 rounded-lg px-2.5 py-1 sm:px-3 sm:py-1.5"
              >
                <div className="flex items-center justify-between gap-2 sm:gap-3 text-[11px] sm:text-xs text-white mb-1">
                  <span className="flex items-center gap-1 sm:gap-1.5 font-medium truncate">
                    <PowerIcon type={p.type} />
                    {meta.label}
                  </span>
                  <span className="font-mono-num text-slate-300 shrink-0">
                    {Math.ceil(p.remaining)}s
                  </span>
                </div>
                <div className="h-1 w-full bg-white/15 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${meta.color} transition-all duration-100`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col items-end gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          {distance < 35 && (
            <>
              <div className="sm:hidden bg-[#0b1929]/80 border border-white/10 rounded-lg px-2.5 py-1 text-[11px] text-slate-200 pointer-events-none">
                Swipe Lanes · Up Jump · Down Slide
              </div>
              <div className="hidden sm:block bg-[#0b1929]/80 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-200 pointer-events-none">
                Swipe or Arrows / WASD · Space Jump
              </div>
            </>
          )}

          <button
            type="button"
            disabled={hoverboardCharges <= 0 || isBoardActive}
            onClick={onActivateHoverboard}
            className={`min-h-[42px] sm:min-h-[48px] px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border font-semibold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-colors ${
              isBoardActive
                ? 'bg-violet-500/80 border-violet-300 text-white'
                : hoverboardCharges > 0
                ? 'bg-[#0b1929]/88 border-sky-400/50 text-white hover:bg-[#132942] cursor-pointer'
                : 'bg-[#0b1929]/60 border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Zap className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Hoverboard</span>
            <span className="font-mono-num text-xs text-sky-300">
              {hoverboardCharges}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
