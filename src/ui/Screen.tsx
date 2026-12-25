import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SiteFooter } from './SiteFooter';
import { space, useTheme } from './theme';
import { FORM_WIDTH, PAGE_WIDTH, PageWidthContext, useWide } from './wide';

interface Props {
  children: ReactNode;
  /** Runs to the edges of the screen, above the content. */
  hero?: ReactNode;
  /** Stays visible below the scrolling part, for example a save button. */
  footer?: ReactNode;
  /** Floats above the lower edge, for example a confirmation. */
  overlay?: ReactNode;
  /** Set on screens without a navigation header above them. */
  withoutHeader?: boolean;
  /** A page with columns or a list, which uses the full width of a website. Forms stay narrow. */
  page?: boolean;
}

export function Screen(props: Props) {
  return useWide() ? <WebPage {...props} /> : <PhoneScreen {...props} />;
}

function PhoneScreen({ children, hero, footer, overlay, withoutHeader = false }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={[styles.fill, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={withoutHeader ? 0 : 90}>
      <ScrollView keyboardShouldPersistTaps="handled">
        {hero}
        <View style={[styles.content, hero ? styles.afterHero : withoutHeader && { paddingTop: insets.top + space.l }]}>
          {children}
        </View>
        {withoutHeader && <SiteFooter />}
      </ScrollView>
      {overlay && <View style={styles.overlay}>{overlay}</View>}
      {footer && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space.m }]}>
          <View style={styles.footerInner}>{footer}</View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

/** Everything scrolls together, and buttons belong to the page instead of sticking to its lower edge. */
function WebPage({ children, hero, footer, overlay, page = false }: Props) {
  const theme = useTheme();
  const maxWidth = page ? PAGE_WIDTH : FORM_WIDTH;
  const actions = footer ? <View style={styles.actions}>{footer}</View> : null;
  return (
    <PageWidthContext value={maxWidth}>
      <View role="main" style={[styles.fill, { backgroundColor: theme.background }]}>
        <ScrollView>
          {hero}
          <View style={[styles.content, styles.web, { maxWidth }]}>
            {page ? (
              <>
                {actions}
                {children}
              </>
            ) : (
              <View style={[styles.form, { borderColor: theme.line }]}>
                {children}
                {actions}
              </View>
            )}
          </View>
          {page && <SiteFooter />}
        </ScrollView>
        {overlay && <View style={styles.overlay}>{overlay}</View>}
      </View>
    </PageWidthContext>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: space.l, paddingBottom: 48, gap: space.l, width: '100%', maxWidth: 640, alignSelf: 'center' },
  afterHero: { paddingTop: space.s },
  footer: { paddingTop: space.m, paddingHorizontal: space.l },
  footerInner: { width: '100%', maxWidth: 600, alignSelf: 'center', gap: space.s },
  overlay: {
    position: 'absolute', left: space.l, right: space.l, bottom: space.l, alignItems: 'center', pointerEvents: 'box-none',
  },
  web: { paddingTop: space.l, paddingBottom: 72, gap: space.xl },
  form: { borderWidth: 1, borderRadius: 24, padding: space.xl, gap: space.l },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.l },
});
