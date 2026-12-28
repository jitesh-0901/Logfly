import { useEffect, useState } from 'react';
import { computeElapsedSeconds } from '@/utils/formatters';

/**
 * Visual-only timer derived from a persisted server timestamp.
 * Survives page refreshes without drifting or relying on setInterval for state.
 */
export function useServerTimer(startAtIso: string | null | undefined, baseSeconds = 0, subtractSeconds = 0): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!startAtIso) return;
    const id = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [startAtIso]);

  if (!startAtIso) {
    return baseSeconds;
  }
  void tick;
  return Math.max(0, baseSeconds + computeElapsedSeconds(startAtIso) - subtractSeconds);
}
