import { useEffect, useState } from 'react';
import { computeElapsedSeconds } from '@/utils/formatters';

/**
 * Visual-only timer derived from a persisted server timestamp.
 * Survives page refreshes without drifting or relying on setInterval for state.
 */
export function useServerTimer(startAtIso: string | null | undefined, baseSeconds = 0, subtractSeconds = 0): number {
  const [elapsed, setElapsed] = useState<number>(() => {
    if (!startAtIso) return baseSeconds;
    return Math.max(0, baseSeconds + computeElapsedSeconds(startAtIso) - subtractSeconds);
  });

  useEffect(() => {
    if (!startAtIso) {
      setElapsed(baseSeconds);
      return;
    }

    const update = () => {
      setElapsed(Math.max(0, baseSeconds + computeElapsedSeconds(startAtIso) - subtractSeconds));
    };

    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [startAtIso, baseSeconds, subtractSeconds]);

  return elapsed;
}
