import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

type BackHandlerFn = () => boolean | void;

interface StackEntry {
  id: symbol;
  handler: BackHandlerFn;
}

const backStack: StackEntry[] = [];

/**
 * Registers an overlay/modal/sub-view handler on a LIFO stack so pressing
 * the hardware back button closes the topmost layer instead of exiting the app.
 */
export function registerBackHandler(handler: BackHandlerFn): () => void {
  const id = Symbol('back-handler');
  backStack.push({ id, handler });
  return () => {
    const idx = backStack.findIndex((entry) => entry.id === id);
    if (idx !== -1) {
      backStack.splice(idx, 1);
    }
  };
}

/**
 * Runs the topmost registered back handler, if any.
 * Returns true if a handler consumed the back press.
 */
export function consumeBackHandler(): boolean {
  for (let i = backStack.length - 1; i >= 0; i--) {
    const entry = backStack[i];
    if (!entry) continue;
    const handled = entry.handler();
    if (handled !== false) {
      return true;
    }
  }
  return false;
}

/**
 * React hook: keeps a handler registered on the LIFO back stack whenever `active` is true.
 */
export function useBackHandler(active: boolean, onBack: () => boolean | void): void {
  const callbackRef = useRef(onBack);
  callbackRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    return registerBackHandler(() => callbackRef.current());
  }, [active]);
}

/**
 * Safe in-app back navigation with fallback to a default route when history stack is empty.
 */
export function useSafeBack(fallbackPath = '/') {
  const navigate = useNavigate();
  return () => {
    const idx = typeof window !== 'undefined' ? window.history.state?.idx : 0;
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1);
    } else {
      navigate(fallbackPath, { replace: true });
    }
  };
}
