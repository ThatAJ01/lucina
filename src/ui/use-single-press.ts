import { useRef } from 'react';

const PAUSE = 700;

/**
 * Ignores the second tap of an accidental double tap. A tired hand would
 * otherwise log two diapers, save an entry twice or open a screen twice.
 */
export function useSinglePress<T extends (() => void) | undefined>(onPress: T): T {
  const last = useRef(-PAUSE);
  if (!onPress) return onPress;
  return (() => {
    const now = performance.now();
    if (now - last.current < PAUSE) return;
    last.current = now;
    onPress();
  }) as T;
}
