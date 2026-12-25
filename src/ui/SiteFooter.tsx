import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { t } from '@/i18n';

import { Text } from './Text';
import { space, useTheme } from './theme';
import { PAGE_WIDTH, useWide } from './wide';

const CODE_URL = 'https://github.com/ThatAJ01/lucina';

/** At the end of every main page: what Lucina is not, whose code it is, and who sees the data. */
export function SiteFooter() {
  const theme = useTheme();
  const wide = useWide();
  return (
    <View role="contentinfo" style={[styles.footer, { backgroundColor: theme.sunken }]}>
      <View style={[styles.inner, wide && styles.wide]}>
        <View style={wide && styles.column}>
          <Text variant="label">{t('Not a doctor')}</Text>
          <Text variant="small">
            {t('Lucina keeps notes. It does not give medical advice. If you are worried about your baby, call your doctor.')}
          </Text>
        </View>
        <View style={wide && styles.column}>
          <Text variant="label">{t('Your baby’s data is not public')}</Text>
          <Text variant="small">
            {t('Only the code is public, never what you log. Entries stay on this device. If you sign in, they are also kept on the Lucina server, and in the app only the people you invite see them. Whoever runs the server could technically reach them, as with any online service.')}
          </Text>
        </View>
        <View style={wide && styles.column}>
          <Text variant="label">{t('Open source')}</Text>
          <Text variant="small">{t('Lucina is free, and anybody can read, check and improve its code (MIT licence).')}</Text>
          <Link href={CODE_URL} target="_blank" rel="noopener noreferrer" style={styles.link}>
            <Text variant="label" color="primary">{t('Code on GitHub')}</Text>
          </Link>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingVertical: space.xl },
  inner: { gap: space.l, width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: space.l },
  wide: { flexDirection: 'row', gap: 40, maxWidth: PAGE_WIDTH },
  column: { flex: 1 },
  link: { paddingVertical: space.m, alignSelf: 'flex-start' },
});
