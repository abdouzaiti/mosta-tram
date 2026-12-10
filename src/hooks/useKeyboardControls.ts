import { useEffect, useRef } from 'react';
import { GameInputAction } from '../game/GameState';

export function useKeyboardControls(
  onAction: (action: GameInputAction) => void,
  enabled: boolean
) {
  const callbackRef = useRef(onAction);
  callbackRef.current = onAction;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!enabled) return;
      if (e.repeat) return;

      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          callbackRef.current('left');
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          callbackRef.current('right');
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          e.preventDefault();
          callbackRef.current('jump');
          break;
        case 'ArrowDown':
        case 'KeyS':
          e.preventDefault();
          callbackRef.current('slide');
          break;
        case 'KeyH':
        case 'KeyB':
        case 'ShiftLeft':
          e.preventDefault();
          callbackRef.current('hoverboard');
          break;
        case 'Escape':
        case 'KeyP':
          e.preventDefault();
          callbackRef.current('pause');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
