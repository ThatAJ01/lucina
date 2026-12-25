/** How this visitor can put Lucina on the home screen; null when there is nothing to do. */
export type Pinning = { how: 'share-menu' | 'browser-menu' } | { how: 'button'; pin: () => Promise<void> } | null;

/** Apps from a store are on the home screen already. The website uses pinning.web.ts. */
export const usePinning = (): Pinning => null;
export const startWebsite = () => undefined;
export const usePageColor = (_color: string) => undefined;
