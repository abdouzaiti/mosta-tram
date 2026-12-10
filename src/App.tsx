import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { GameCanvas } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { GameOver } from './components/GameOver';
import { MainMenu } from './components/MainMenu';
import { PauseMenu } from './components/PauseMenu';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { areGameAssetsReady, preloadAllGameAssets } from './game/AssetPreloader';
import { GameEngine } from './game/GameEngine';
import { useGameStore } from './store/useGameStore';

// Kick off GLB + texture downloads immediately on app entry
preloadAllGameAssets();

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  const [assetsReady, setAssetsReady] = useState(() => areGameAssetsReady());
  const phase = useGameStore((s) => s.phase);
  const activeModal = useGameStore((s) => s.activeModal);

  useEffect(() => {
    if (assetsReady) return;
    let active = true;
    preloadAllGameAssets().then(() => {
      if (active) setAssetsReady(true);
    });
    return () => {
      active = false;
    };
  }, [assetsReady]);

  if (!assetsReady) {
    return (
      <main className="relative w-full h-full overflow-hidden bg-[#0b1929] flex items-center justify-center p-6 safe-top safe-bottom">
        <div className="w-full max-w-xs bg-[#0d1f33] border border-white/15 rounded-2xl p-6 text-center shadow-2xl">
          <p className="text-[11px] font-medium tracking-wider text-sky-300 uppercase mb-1">
            Mostaganem · Algeria
          </p>
          <h1 className="font-display text-4xl font-extrabold italic tracking-tight text-white leading-none mb-5">
            MOSTA <span className="text-sky-400">RUSH</span>
          </h1>
          <div className="flex items-center justify-center gap-2.5 text-sm font-medium text-slate-200">
            <Loader2 className="w-5 h-5 animate-spin text-sky-400 shrink-0" />
            <span>Loading 3D models...</span>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b1929]">
      <GameCanvas
        onEngineReady={(engine) => {
          engineRef.current = engine;
        }}
      />

      {phase === 'menu' && <MainMenu key="menu" />}
      {phase === 'playing' && (
        <GameHUD
          key="hud"
          onActivateHoverboard={() => engineRef.current?.tryActivateHoverboard()}
        />
      )}
      {phase === 'paused' && <PauseMenu key="pause" />}
      {phase === 'gameover' && <GameOver key="gameover" />}

      <AnimatePresence>
        {activeModal === 'shop' && <ShopModal key="shop" />}
        {activeModal === 'settings' && <SettingsModal key="settings" />}
      </AnimatePresence>
    </main>
  );
}
