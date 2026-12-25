import { Link, router, usePathname, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useActiveChild, useChildren, useSees } from '@/data/hooks';
import { chooseLanguage, setMeta } from '@/data/store';
import type { Part } from '@/domain/access';
import { currentLanguage, LANGUAGES, t, type MessageKey } from '@/i18n';
import { Avatar } from '@/ui/Avatar';
import { Glyph } from '@/ui/Glyph';
import { Text } from '@/ui/Text';
import { radius, space, useTheme } from '@/ui/theme';
import { isHovered, PAGE_WIDTH } from '@/ui/wide';

const LINKS: { href: Href; title: MessageKey; part?: Part }[] = [
  { href: '/', title: 'Today' },
  { href: '/calendar', title: 'Calendar' },
  { href: '/stats', title: 'Growth' },
  { href: '/routines', title: 'Care plan', part: 'plan' },
  { href: '/documents', title: 'Documents', part: 'documents' },
  { href: '/more', title: 'Settings' },
];

/** The navigation of the website on wide screens. Phones have the bar at the bottom instead. */
export function SiteHeader() {
  const theme = useTheme();
  const path = usePathname();
  const child = useActiveChild();
  const sees = useSees(child?.id);
  return (
    <View role="banner" style={[styles.bar, { backgroundColor: theme.background, borderBottomColor: theme.line }]}>
      <View style={styles.inner}>
        <Link href={child ? '/' : '/welcome'} asChild>
          <Pressable accessibilityLabel="Lucina">
            <View style={styles.logo}>
              <Avatar avatar="" size={40} />
              <Text variant="heading">Lucina</Text>
            </View>
          </Pressable>
        </Link>
        <View role="navigation" style={styles.links}>
          {child &&
            LINKS.filter(({ part }) => !part || sees(part)).map(({ href, title }) => {
              const active = path === href;
              return (
                <Link key={title} href={href} asChild>
                  <Pressable aria-current={active ? 'page' : undefined}>
                    {(state) => (
                      <View
                        style={[
                          styles.link,
                          { backgroundColor: active ? theme.primarySoft : isHovered(state) ? theme.sunken : undefined },
                        ]}>
                        <Text variant="label" color={active ? 'text' : 'muted'}>{t(title)}</Text>
                      </View>
                    )}
                  </Pressable>
                </Link>
              );
            })}
        </View>
        {child ? <ChildSwitch /> : <LanguageLinks />}
        <Link href="/emergency" asChild>
          <Pressable>
            {(state) => (
              <View style={[styles.help, { backgroundColor: theme.dangerSoft, opacity: isHovered(state) ? 0.8 : 1 }]}>
                <Glyph name="cross" size={20} color={theme.danger} />
                <Text variant="label" color="danger">{t('Emergency')}</Text>
              </View>
            )}
          </Pressable>
        </Link>
      </View>
    </View>
  );
}

/** All children of the family. The active one opens its profile. */
function ChildSwitch() {
  const theme = useTheme();
  const active = useActiveChild();
  return (
    <View style={styles.children}>
      {useChildren().map((child) => {
        const isActive = child.id === active?.id;
        return (
          <Pressable
            key={child.id}
            accessibilityRole="button"
            accessibilityLabel={t(isActive ? 'Edit the profile of {name}' : 'Switch to {name}', { name: child.name })}
            onPress={() =>
              isActive ? router.push({ pathname: '/child', params: { id: child.id } }) : setMeta('activeChildId', child.id)
            }
            style={[styles.child, { borderColor: isActive ? theme.primary : 'transparent' }]}>
            <Avatar avatar={child.avatar} size={36} />
          </Pressable>
        );
      })}
    </View>
  );
}

function LanguageLinks() {
  return LANGUAGES.filter(({ value }) => value !== currentLanguage()).map(({ value, label }) => (
    <Pressable key={value} accessibilityRole="button" onPress={() => chooseLanguage(value)} style={styles.link}>
      <Text variant="label" color="muted">{label}</Text>
    </Pressable>
  ));
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, zIndex: 1 },
  inner: {
    flexDirection: 'row', alignItems: 'center', gap: space.m, height: 72,
    width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', paddingHorizontal: space.l,
  },
  logo: { flexDirection: 'row', alignItems: 'center', gap: space.s, marginRight: space.m },
  links: { flex: 1, flexDirection: 'row', gap: 2 },
  link: { paddingHorizontal: space.m, height: 40, borderRadius: radius.full, justifyContent: 'center' },
  children: { flexDirection: 'row' },
  child: { borderWidth: 2, borderRadius: radius.full, padding: 2 },
  help: { flexDirection: 'row', alignItems: 'center', gap: space.s, height: 40, paddingHorizontal: space.m, borderRadius: radius.full },
});
