import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useActiveChild, useApgar, useMetrics, useRecords, useSees, useUnits } from '@/data/hooks';
import { formatAge, toDateKey } from '@/domain/dates';
import { checkupFigures, checkupReport } from '@/domain/report';
import { count, t } from '@/i18n';
import { Band } from '@/ui/Band';
import { Button, LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { ChoiceChips } from '@/ui/Chips';
import { FormError, Notice } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { shareText } from '@/ui/share-text';
import { Text } from '@/ui/Text';
import { space, useTheme } from '@/ui/theme';
import { useAction } from '@/ui/use-action';
import { useNow } from '@/ui/use-now';
import { Columns, Panel, useWide } from '@/ui/wide';

import { DailyChart } from './DailyChart';
import { GrowthChart } from './GrowthChart';
import { MetricChart } from './MetricCharts';

const PERIODS = [7, 14, 30];

export function StatsScreen() {
  const child = useActiveChild();
  const entries = useRecords('entries', child?.id);
  const metrics = useMetrics(child?.id);
  const sees = useSees(child?.id);
  const apgar = useApgar(child?.id)?.data.scores;
  const units = useUnits();
  const theme = useTheme();
  const now = useNow(60_000);
  const wide = useWide();
  const [days, setDays] = useState(7);
  const [message, setMessage] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  if (!child) return null;

  const { figures, trackedDays } = checkupFigures(child, entries, units, now, days, sees);

  const hasDaily = sees('feeding') || sees('sleep') || sees('diaper');
  const checkup = (hasDaily || sees('growth')) && (
    <Panel>
      <Section title={t('For the checkup')}>
        <ChoiceChips value={days} onChange={setDays} choices={PERIODS.map((value) => ({ value, label: count('days', value) }))} />
        {figures.length > 0 ? (
          <View style={styles.grid}>
            {figures.map((figure) => (
              <View key={figure.label} style={[styles.figure, { borderBottomColor: theme.line }]}>
                <Text variant="small" color="muted">{figure.label}</Text>
                <Text variant="figure">{figure.value}</Text>
                <Text variant="small" color="muted">{figure.detail}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text color="muted">{t('Averages appear after the first full day of logging.')}</Text>
        )}
        {trackedDays > 0 && (
          <Text variant="small" color="muted">
            {count('trackedDays', trackedDays)}
          </Text>
        )}
        <Button
          title={t('Share with your doctor')}
          icon="share-variant"
          busy={busy}
          onPress={() => run(async () => setMessage(await shareText(checkupReport(child, entries, units, now, days, sees, apgar))))}
        />
        {message && <Notice level="info" title={message} />}
        <FormError message={error} />
      </Section>
    </Panel>
  );

  return (
    <Screen
      withoutHeader
      page
      hero={
        <Band
          tone="body"
          glyph="scale"
          title={t('How {name} is growing', { name: child.name })}
          detail={formatAge(child.birthDate, toDateKey(now))}
        />
      }>
      <Columns
        main={
          <>
            {!sees('growth') && !hasDaily && !sees('stats') && <Text color="muted">{t('This part is not shared with you.')}</Text>}
            {sees('growth') && (
              <Panel>
                <GrowthChart child={child} entries={entries} units={units} />
              </Panel>
            )}
            {!wide && checkup}
            {hasDaily && (
              <Panel>
                <Section title={t('Day by day')}>
                  <DailyChart entries={entries} units={units} days={days} now={now} sees={sees} />
                </Section>
              </Panel>
            )}
            {sees('stats') && (
              <Panel>
                <Section title={t('Your own stats')} action={<LinkButton title={t('Edit')} onPress={() => router.push('/metrics')} />}>
                  {metrics.length === 0 && (
                    <Text color="muted">{t('Add anything else you want to follow, for example oxygen level or crying.')}</Text>
                  )}
                  {metrics.map((metric) => (
                    <MetricChart key={metric.id} metric={metric} entries={entries} days={days} now={now} />
                  ))}
                </Section>
              </Panel>
            )}
          </>
        }
        side={wide && checkup}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.l },
  figure: { flexGrow: 1, flexBasis: '42%', paddingVertical: space.m, gap: 1, borderBottomWidth: 1 },
});
