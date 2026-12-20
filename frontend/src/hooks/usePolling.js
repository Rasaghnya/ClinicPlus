import { useEffect, useRef } from 'react';

/**
 * Clean interval polling hook that pauses when tab is hidden
 * and prevents overlapping requests.
 */
export function usePolling(callback, intervalMs = 5000, enabled = true) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return undefined;
    let isCancelled = false;
    let isRunning = false;

    const tick = async () => {
      if (isCancelled || isRunning || document.visibilityState === 'hidden') return;
      isRunning = true;
      try {
        await savedCallback.current();
      } finally {
        isRunning = false;
      }
    };

    const timer = setInterval(tick, intervalMs);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      isCancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intervalMs, enabled]);
}
