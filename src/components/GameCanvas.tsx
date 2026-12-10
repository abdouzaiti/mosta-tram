import { useCallback, useEffect, useRef } from 'react';
import { audioManager } from '../game/AudioManager';
import { GameEngine } from '../game/GameEngine';
import { GameInputAction } from '../game/GameState';
import { useKeyboardControls } from '../hooks/useKeyboardControls';
import { useSwipeControls } from '../hooks/useSwipeControls';
import { useGameStore } from '../store/useGameStore';

interface GameCanvasProps {
  onEngineReady?: (engine: GameEngine) => void;
}

export function GameCanvas({ onEngineReady }: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const phase = useGameStore((s) => s.phase);
  const activeModal = useGameStore((s) => s.activeModal);
  const runId = useGameStore((s) => s.runId);
  const selectedCharacter = useGameStore((s) => s.selectedCharacter);
  const selectedBoard = useGameStore((s) => s.selectedBoard);
  const quality = useGameStore((s) => s.settings.quality);
  const musicVolume = useGameStore((s) => s.settings.musicVolume);
  const sfxVolume = useGameStore((s) => s.settings.sfxVolume);
  const muted = useGameStore((s) => s.settings.muted);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new GameEngine(el);
    engineRef.current = engine;
    onEngineReady?.(engine);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL canvas once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Trigger new run whenever runId increments
  useEffect(() => {
    if (runId > 0 && engineRef.current) {
      engineRef.current.startNewRun();
    }
  }, [runId]);

  // Return to menu diorama when phase transitions back to 'menu'
  useEffect(() => {
    if (phase === 'menu' && engineRef.current) {
      engineRef.current.returnToMenu();
    } else if (phase === 'paused' && engineRef.current) {
      engineRef.current.requestRender();
    }
  }, [phase]);

  // Sync character & hoverboard skin changes immediately
  useEffect(() => {
    engineRef.current?.syncAppearance();
  }, [selectedCharacter, selectedBoard]);

  // Sync graphics quality only when quality changes (never on volume slider drag)
  useEffect(() => {
    engineRef.current?.applyQuality(quality);
  }, [quality]);

  // Sync audio volumes & mute cleanly
  useEffect(() => {
    audioManager.syncVolumes();
  }, [musicVolume, sfxVolume, muted]);

  const handleAction = useCallback((action: GameInputAction) => {
    engineRef.current?.handleInput(action);
  }, []);

  const keyboardEnabled = phase === 'playing' || phase === 'paused' || activeModal !== 'none';
  useKeyboardControls(handleAction, keyboardEnabled);
  useSwipeControls(mountRef, handleAction, phase === 'playing' && activeModal === 'none');

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#0b1929]"
      aria-label="Mosta Rush 3D Game Viewport"
    />
  );
}
