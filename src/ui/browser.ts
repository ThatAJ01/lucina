/** Questions about the browser. Only for files ending in .web.ts. */

export const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches;

/** Closing the share sheet is not an error. */
export const wasCancelled = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';

/** iPads say they are Macs, but no Mac has a touch screen. */
export const isAppleDevice = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Opened from the home screen instead of a browser tab. */
export const isPinned = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
