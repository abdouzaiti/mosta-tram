import { useEffect, useRef } from 'react';
import { GameInputAction } from '../game/GameState';

export function useSwipeControls(
  targetRef: React.RefObject<HTMLElement | null>,
  onAction: (action: GameInputAction) => void,
  enabled: boolean
) {
  const callbackRef = useRef(onAction);
  callbackRef.current = onAction;

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let tracking = false;
    let lastTapTime = 0;
    const SWIPE_THRESHOLD = 26;

    const onTouchStart = (e: TouchEvent) => {
      if (!enabled || e.touches.length === 0) return;
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      tracking = true;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!enabled || !tracking || e.touches.length === 0) return;
      // Prevent browser scrolling during active gameplay
      e.preventDefault();
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) {
        return;
      }

      if (Math.abs(dx) > Math.abs(dy)) {
        callbackRef.current(dx > 0 ? 'right' : 'left');
      } else {
        callbackRef.current(dy < 0 ? 'jump' : 'slide');
      }
      tracking = false;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!enabled) return;
      if (tracking) {
        // Quick tap without swipe: detect double-tap for Hoverboard
        const now = performance.now();
        if (now - lastTapTime < 280) {
          callbackRef.current('hoverboard');
          lastTapTime = 0;
        } else {
          lastTapTime = now;
        }
      }
      tracking = false;
      if (e.cancelable) e.preventDefault();
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
    };
  }, [targetRef, enabled]);
}
