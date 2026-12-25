import { router } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import { APGAR_SIGNS, type ApgarBand, type ApgarScore } from '@/domain/apgar';
import { type MessageKey, t } from '@/i18n';
import { LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { FormError } from '@/ui/Notice';
import { Divider, Row } from '@/ui/Rows';
import { Text } from '@/ui/Text';
import { space } from '@/ui/theme';
import { useAction } from '@/ui/use-action';

import { BANDS, SIGNS } from './labels';

/** The text on this page is our own; these are the pages it was checked against. */
const SOURCES: { title: string; note: MessageKey; url: string }[] = [
  { title: 'Wikipedia: Apgar score', note: 'Open licence (CC BY-SA)', url: 'https://en.wikipedia.org/wiki/Apgar_score' },
  { title: 'AAP and ACOG: The Apgar Score (2015)', note: 'Statement of American pediatricians and obstetricians', url: 'https://pubmed.ncbi.nlm.nih.gov/26416932/' },
  { title: 'StatPearls: APGAR Score', note: 'Free to read, for health professionals', url: 'https://www.ncbi.nlm.nih.gov/books/NBK470569/' },
  { title: 'MedlinePlus: Apgar score', note: 'Free to read, for parents', url: 'https://medlineplus.gov/ency/article/003402.htm' },
];

const LIMITS: readonly MessageKey[] = [
  'It does not predict how your baby will develop. A low score at 1 minute is often close to normal at 5 minutes.',
  'A 10 is rare. Most babies lose a point for blue hands and feet, which are common right after birth.',
  'Babies born early can score lower only because they are not mature yet. Medicines given to the mother during birth can lower it too.',
  'Some signs are a matter of judgement, so two people can score the same baby differently. Color is harder to judge on darker skin.',
  'Help never waits for the score. A score given while a baby is being helped cannot be compared with that of a baby breathing alone.',
];

/** The five signs with their points. Marks what this baby got, when the record says so. */
export function ApgarSigns({ scores }: { scores: readonly ApgarScore[] }) {
  const detailed = scores.filter((score) => score.signs);
  return (
    <Section title={t('The five signs')}>
      <Text>{t('Each sign gets 0, 1 or 2 points. Together they make 0 to 10.')}</Text>
      <View>
        {APGAR_SIGNS.map((sign) => (
          <View key={sign}>
            <View style={styles.sign}>
              <Text variant="label">{t(SIGNS[sign].label)}</Text>
              {SIGNS[sign].points.map((text, points) => {
                const minutes = detailed.filter((score) => score.signs?.[sign] === points).map((score) => t('{n} min', { n: score.minute }));
                return (
                  <View key={text} style={styles.points}>
                    <Text variant="label" color="muted" style={styles.number}>{points}</Text>
                    <Text style={styles.text}>{t(text)}</Text>
                    {minutes.length > 0 && <Text variant="label">{`✓ ${minutes.join(', ')}`}</Text>}
                  </View>
                );
              })}
            </View>
            <Divider />
          </View>
        ))}
      </View>
    </Section>
  );
}

export function ApgarMethod() {
  const { error, run } = useAction();
  return (
    <>
      <Section title={t('What it is')}>
        <Text>
          {t('A quick check that a doctor or midwife does right after birth. It shows how the baby copes with the change to life outside the womb, and whether help is needed at that moment.')}
        </Text>
      </Section>
      <Section title={t('When it is scored')}>
        <Text>{t('At 1 and 5 minutes after birth. If the total at 5 minutes is below 7, it is repeated every 5 minutes, up to 20 minutes.')}</Text>
      </Section>
      <Section title={t('What the total means')}>
        {(Object.keys(BANDS) as ApgarBand[]).map((band) => (
          <View key={band} style={styles.points}>
            <Text variant="heading" style={styles.range}>{BANDS[band].range}</Text>
            <Text style={styles.text}>{t(BANDS[band].meaning)}</Text>
          </View>
        ))}
      </Section>
      <Section title={t('What it cannot tell')}>
        {LIMITS.map((limit) => <Text key={limit}>{t(limit)}</Text>)}
        <Text>{t('Your pediatrician can explain what your baby’s own score meant.')}</Text>
      </Section>
      <Section title={t('Your checks later on')}>
        <Text>
          {t('Doctors use the score only in the first minutes after birth. Your later checks are notes for you and your doctor, with wording adapted for home. A high total does not prove that your baby is well. If your baby is blue, limp or struggles to breathe now, do not count points, call for help.')}
        </Text>
        <LinkButton title={t('Emergency numbers and doctors')} onPress={() => router.push('/emergency')} />
      </Section>
      <Section title={t('Where the name comes from')}>
        <Text>
          {t('Virginia Apgar, an American anesthesiologist, introduced it in 1952. Later the letters of her name became a memory aid: Appearance, Pulse, Grimace, Activity, Respiration.')}
        </Text>
      </Section>
      <Section title={t('Sources')}>
        <View>
          {SOURCES.map(({ title, note, url }) => (
            <Row
              key={url}
              title={title}
              detail={t(note)}
              onPress={() =>
                run(async () => {
                  try {
                    await Linking.openURL(url);
                  } catch {
                    throw new Error(t('This device cannot open that.'));
                  }
                })
              }
            />
          ))}
        </View>
        <FormError message={error} />
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  sign: { paddingVertical: space.m, gap: space.xs },
  points: { flexDirection: 'row', alignItems: 'baseline', gap: space.m },
  number: { width: 14 },
  range: { width: 58 },
  text: { flex: 1 },
});
