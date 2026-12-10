import { useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { GameCanvas } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { GameOver } from './components/GameOver';
import { MainMenu } from './components/MainMenu';
import { PauseMenu } from './components/PauseMenu';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { SplashScreen } from './components/SplashScreen';
import { GameEngine } from './game/GameEngine';
import { useGameStore } from './store/useGameStore';

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const phase = useGameStore((s) => s.phase);
  const activeModal = useGameStore((s) => s.activeModal);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b1929]">
      <GameCanvas
        onEngineReady={(engine) => {
          engineRef.current = engine;
        }}
      />

      {showSplash && (
        <SplashScreen
          onComplete={() => {
            setShowSplash(false);
          }}
        />
      )}

      {phase === 'menu' && !showSplash && <MainMenu key="menu" />}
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

