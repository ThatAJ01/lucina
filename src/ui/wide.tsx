import { createContext, useContext, type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View, type PressableStateCallbackType } from 'react-native';

import { space, useTheme } from './theme';

/**
 * On a computer Lucina is a website with a navigation at the top and content
 * in columns. On phones and in installed apps it keeps the look of an app.
 */
const FROM = 960;

export const useWide = () => useWindowDimensions().width >= FROM && Platform.OS === 'web';

export const PAGE_WIDTH = 1160;
export const FORM_WIDTH = 720;
/** Width of the page around, so that headings line up with the content below. */
export const PageWidthContext = createContext(FORM_WIDTH);
export const usePageWidth = () => useContext(PageWidthContext);

/** The browser also tells when the mouse is over something. */
export const isHovered = (state: PressableStateCallbackType) => (state as { hovered?: boolean }).hovered === true;

/** A framed part of a wide page. On phones the content simply follows. */
export function Panel({ children }: { children: ReactNode }) {
  const theme = useTheme();
  if (!useWide()) return children;
  return <View style={[styles.panel, { borderColor: theme.line, backgroundColor: theme.background }]}>{children}</View>;
}

/** Two columns on wide pages, one after the other on phones. */
export function Columns({ main, side }: { main: ReactNode; side: ReactNode }) {
  if (!useWide()) {
    return (
      <>
        {main}
        {side}
      </>
    );
  }
  return (
    <View style={styles.columns}>
      <View style={styles.main}>{main}</View>
      <View style={styles.side}>{side}</View>
    </View>
  );
}

/** Equal boxes next to each other on wide pages. */
export function Tiles({ children }: { children: ReactNode }) {
  if (!useWide()) return children;
  return <View style={styles.tiles}>{children}</View>;
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: 24, padding: space.xl, gap: space.l },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  main: { flex: 1, minWidth: 0, gap: space.xl },
  side: { width: 400, gap: space.xl },
  tiles: {
    // The browser fits in as many boxes as there is room for.
    ...({ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' } as object),
    gap: space.l,
  },
});
