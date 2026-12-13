import { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Lock, X, Zap } from 'lucide-react';
import { audioManager } from '../game/AudioManager';
import { CHARACTERS, HOVERBOARDS } from '../game/GameState';
import { useGameStore } from '../store/useGameStore';

type ShopTab = 'runners' | 'boards' | 'upgrades';

export function ShopModal() {
  const [tab, setTab] = useState<ShopTab>('runners');

  const totalCoins = useGameStore((s) => s.totalCoins);
  const unlockedCharacters = useGameStore((s) => s.unlockedCharacters);
  const selectedCharacter = useGameStore((s) => s.selectedCharacter);
  const unlockedBoards = useGameStore((s) => s.unlockedBoards);
  const selectedBoard = useGameStore((s) => s.selectedBoard);
  const hoverboardCharges = useGameStore((s) => s.hoverboardCharges);
  const powerUpLevels = useGameStore((s) => s.powerUpLevels);

  const selectOrBuyCharacter = useGameStore((s) => s.selectOrBuyCharacter);
  const selectOrBuyBoard = useGameStore((s) => s.selectOrBuyBoard);
  const buyHoverboardCharge = useGameStore((s) => s.buyHoverboardCharge);
  const upgradePowerUp = useGameStore((s) => s.upgradePowerUp);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const upgradeItems: {
    key: keyof typeof powerUpLevels;
    name: string;
    desc: string;
  }[] = [
    { key: 'magnet', name: 'Izem Hamra', desc: 'Pulls nearby Mosta coins automatically with Izem Red' },
    { key: 'shield', name: 'Izem Mojito', desc: 'Energy drink that absorbs one obstacle collision' },
    { key: 'boost', name: 'Izem Bayda', desc: 'High-speed invincible sprint powered by Izem White' },
    { key: 'multiplier', name: 'Izem Kahla (2x)', desc: 'Doubles score earned per meter & coin with Izem Black' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-30 bg-[#07111c]/85 flex items-center justify-center p-3 sm:p-4 safe-top safe-bottom"
    >
      <div className="w-full max-w-lg max-h-[90dvh] bg-[#0d1f33] border border-white/15 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 sm:gap-4 px-4 py-3 sm:px-5 sm:py-4 border-b border-white/10">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
              Runners & Shop
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 truncate">
              Unlock Algerian streetwear runners, hoverboards & upgrades
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1 sm:px-3 sm:py-1.5">
              <img src="/coin.png" alt="Coin" className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0" />
              <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-300">
                {totalCoins.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                audioManager.playButton();
                setActiveModal('none');
              }}
              aria-label="Close shop"
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/15 text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 sm:p-1.5 mx-4 mt-3 sm:mx-5 sm:mt-4 bg-[#081524] rounded-xl">
          {(
            [
              ['runners', 'Runners'],
              ['boards', 'Hoverboards'],
              ['upgrades', 'Upgrades'],
            ] as [ShopTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                audioManager.playButton();
                setTab(id);
              }}
              className={`min-h-[38px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-2.5 sm:space-y-3">
          {tab === 'runners' &&
            CHARACTERS.map((char) => {
              const unlocked = unlockedCharacters.includes(char.id);
              const selected = selectedCharacter === char.id;
              const canAfford = totalCoins >= char.price;

              return (
                <div
                  key={char.id}
                  className={`flex items-center justify-between gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl border ${
                    selected
                      ? 'bg-sky-500/15 border-sky-400/60'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl shrink-0 border border-white/20"
                      style={{
                        backgroundColor: `#${char.jacketColor
                          .toString(16)
                          .padStart(6, '0')}`,
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-base font-bold text-white truncate">
                        {char.name}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {char.title}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => {
                      if (selectOrBuyCharacter(char.id)) {
                        audioManager.playPowerUp();
                      }
                    }}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
                      selected
                        ? 'bg-sky-500 text-slate-950'
                        : unlocked
                        ? 'bg-white/15 hover:bg-white/25 text-white cursor-pointer'
                        : canAfford
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                        : 'bg-white/5 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="w-4 h-4" /> Equipped
                      </>
                    ) : unlocked ? (
                      'Select'
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" /> {char.price}
                      </>
                    )}
                  </button>
                </div>
              );
            })}

          {tab === 'boards' && (
            <>
              {/* Buy Hoverboard Charges */}
              <div className="flex items-center justify-between gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl bg-violet-500/15 border border-violet-400/40">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-violet-300 shrink-0" />
                    Hoverboard Charges
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    In Stock: <span className="font-mono-num font-bold text-white">{hoverboardCharges}</span> · Double-tap or press H
                  </p>
                </div>
                <button
                  type="button"
                  disabled={totalCoins < 40}
                  onClick={() => {
                    if (buyHoverboardCharge()) audioManager.playCoin(2);
                  }}
                  className={`min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold shrink-0 ${
                    totalCoins >= 40
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  +1 (40)
                </button>
              </div>

              {HOVERBOARDS.map((board) => {
                const unlocked = unlockedBoards.includes(board.id);
                const selected = selectedBoard === board.id;
                const canAfford = totalCoins >= board.price;

                return (
                  <div
                    key={board.id}
                    className={`flex items-center justify-between gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl border ${
                      selected
                        ? 'bg-sky-500/15 border-sky-400/60'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                      {board.previewImage ? (
                        <img
                          src={board.previewImage}
                          alt={board.name}
                          className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl shrink-0 border border-white/20 object-cover"
                        />
                      ) : (
                        <div
                          className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl shrink-0 border border-white/20"
                          style={{
                            backgroundColor: `#${board.primaryColor
                              .toString(16)
                              .padStart(6, '0')}`,
                          }}
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-bold text-white truncate">
                          {board.name}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {board.description}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked && !canAfford}
                      onClick={() => {
                        if (selectOrBuyBoard(board.id)) audioManager.playPowerUp();
                      }}
                      className={`min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold shrink-0 ${
                        selected
                          ? 'bg-sky-500 text-slate-950'
                          : unlocked
                          ? 'bg-white/15 hover:bg-white/25 text-white cursor-pointer'
                          : canAfford
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                          : 'bg-white/5 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {selected ? 'Equipped' : unlocked ? 'Select' : `${board.price} Coins`}
                    </button>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'upgrades' &&
            upgradeItems.map((item) => {
              const level = powerUpLevels[item.key];
              const isMax = level >= 5;
              const cost = level * 100;
              const canAfford = totalCoins >= cost;

              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl bg-white/5 border border-white/10"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm sm:text-base font-bold text-white truncate">{item.name}</p>
                      <span className="font-mono-num text-xs text-sky-300 shrink-0">
                        Lv.{level}/5
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{item.desc}</p>
                    <div className="flex gap-1 mt-2">
                      {[1, 2, 3, 4, 5].map((pip) => (
                        <span
                          key={pip}
                          className={`h-1.5 w-5 sm:w-6 rounded-full ${
                            pip <= level ? 'bg-sky-400' : 'bg-white/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isMax || !canAfford}
                    onClick={() => {
                      if (upgradePowerUp(item.key)) audioManager.playPowerUp();
                    }}
                    className={`min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold shrink-0 ${
                      isMax
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : canAfford
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                        : 'bg-white/5 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isMax ? 'Maxed' : `${cost} Coins`}
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </motion.div>
  );
}
