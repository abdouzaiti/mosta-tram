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
    let swipedInGesture = false;
    let lastSwipeTime = 0;
    let lastTapTime = 0;

    const INITIAL_THRESHOLD = 20;
    const CHAIN_THRESHOLD = 38;

    const processSwipe = (clientX: number, clientY: number) => {
      const dx = clientX - startX;
      const dy = clientY - startY;
      const threshold = swipedInGesture ? CHAIN_THRESHOLD : INITIAL_THRESHOLD;

      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
        return;
      }

      const now = performance.now();
      if (swipedInGesture && now - lastSwipeTime < 90) {
        return;
      }

      if (Math.abs(dx) > Math.abs(dy)) {
        callbackRef.current(dx > 0 ? 'right' : 'left');
      } else {
        callbackRef.current(dy < 0 ? 'jump' : 'slide');
      }

      // Allow fluid chained swipes (e.g. swipe left then up without lifting finger)
      startX = clientX;
      startY = clientY;
      swipedInGesture = true;
      lastSwipeTime = now;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!enabled || e.touches.length === 0) return;
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      tracking = true;
      swipedInGesture = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!enabled || !tracking || e.touches.length === 0) return;
      e.preventDefault();
      const t = e.touches[0];
      processSwipe(t.clientX, t.clientY);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!enabled) return;
      if (tracking && !swipedInGesture) {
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
      swipedInGesture = false;
      if (e.cancelable) e.preventDefault();
    };

    // Mouse-drag swipe support for desktop pointer users
    let mouseDown = false;
    const onPointerDown = (e: PointerEvent) => {
      if (!enabled || e.pointerType !== 'mouse' || e.button !== 0) return;
      startX = e.clientX;
      startY = e.clientY;
      mouseDown = true;
      swipedInGesture = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!enabled || !mouseDown || e.pointerType !== 'mouse') return;
      processSwipe(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mouseDown = false;
      swipedInGesture = false;
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [targetRef, enabled]);
}
