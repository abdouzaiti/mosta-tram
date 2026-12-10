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

  // Interactive 360 Menu Camera Orbit & Zoom
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let isPointerDown = false;
    let lastX = 0;
    let lastY = 0;
    let initialPinchDist = 0;

    const getPinchDistance = (touches: TouchList) => {
      if (touches.length < 2) return 0;
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    };

    const onPointerDown = (e: PointerEvent) => {
      const state = useGameStore.getState();
      if (state.phase !== 'menu' || state.activeModal !== 'none') return;
      isPointerDown = true;
      lastX = e.clientX;
      lastY = e.clientY;
      engineRef.current?.setMenuCameraDragging(true);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isPointerDown) return;
      const state = useGameStore.getState();
      if (state.phase !== 'menu') return;

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      engineRef.current?.rotateMenuCamera(-dx, dy);
    };

    const onPointerUp = () => {
      if (!isPointerDown) return;
      isPointerDown = false;
      engineRef.current?.setMenuCameraDragging(false);
    };

    const onWheel = (e: WheelEvent) => {
      const state = useGameStore.getState();
      if (state.phase !== 'menu' || state.activeModal !== 'none') return;
      e.preventDefault();
      engineRef.current?.zoomMenuCamera(e.deltaY * 0.005);
    };

    const onTouchStart = (e: TouchEvent) => {
      const state = useGameStore.getState();
      if (state.phase !== 'menu') return;
      if (e.touches.length === 2) {
        initialPinchDist = getPinchDistance(e.touches);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const state = useGameStore.getState();
      if (state.phase !== 'menu') return;
      if (e.touches.length === 2 && initialPinchDist > 0) {
        const currentDist = getPinchDistance(e.touches);
        const diff = initialPinchDist - currentDist;
        initialPinchDist = currentDist;
        engineRef.current?.zoomMenuCamera(diff * 0.02);
      }
    };

    el.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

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
