import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { sumSigns } from '@/domain/apgar';
import { formatDate, formatTime, fromDateKey, lastDays, toDateKey } from '@/domain/dates';
import type { ApgarCheck } from '@/domain/types';
import { count, t } from '@/i18n';
import { Button, LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { LineChart } from '@/ui/charts/LineChart';
import { ChoiceChips } from '@/ui/Chips';
import { Row } from '@/ui/Rows';
import { Text } from '@/ui/Text';
import { useNow } from '@/ui/use-now';

const PERIODS = [30, 90, 180];
const SHOWN = 5;

const when = (check: ApgarCheck) => `${formatDate(check.startAt)}, ${formatTime(check.startAt)}`;

/** Checks over the months, newest first in the list and left to right in the chart. */
export function ApgarHistory({ checks, canEdit }: { checks: readonly ApgarCheck[]; canEdit: boolean }) {
  const now = useNow(60_000);
  const [days, setDays] = useState(PERIODS[0]);
  const [showAll, setShowAll] = useState(false);
  const newest = [...checks].sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));
  const dates = lastDays(toDateKey(now), days);
  const from = fromDateKey(dates[0]).getTime();
  const inPeriod = newest.filter((check) => Date.parse(check.startAt) >= from).reverse();
  const latest = inPeriod.at(-1);
  const every = Math.ceil(days / 4);

  return (
    <Section title={t('Checks over time')}>
      <Text color="muted">
        {t('Go through the five signs whenever you like and keep the results as a log. The total adds up by itself.')}
      </Text>
      {canEdit && <Button title={t('New Apgar check')} icon="plus" onPress={() => router.push('/apgar-check')} />}
      {newest.length > 0 && (
        <>
          <ChoiceChips value={days} onChange={setDays} choices={PERIODS.map((value) => ({ value, label: count('days', value) }))} />
          {latest ? (
            <LineChart
              title={t('Total of the five signs')}
              summary={t('{total} of 10', { total: sumSigns(latest.data.check) })}
              points={inPeriod.map((check) => ({ x: Date.parse(check.startAt), y: sumSigns(check.data.check), label: when(check) }))}
              xDomain={[from, now.getTime()]}
              yDomain={[0, 10]}
              xTicks={dates
                .filter((_, i) => i % every === 0)
                .map((d) => ({ x: fromDateKey(d).getTime(), label: formatDate(d, { day: 'numeric', month: 'numeric' }) }))}
              format={String}
              tone="body"
            />
          ) : (
            <Text color="muted">{t('Nothing logged in this period.')}</Text>
          )}
          <View>
            {(showAll ? newest : newest.slice(0, SHOWN)).map((check) => (
              <Row
                key={check.id}
                title={t('{total} of 10', { total: sumSigns(check.data.check) })}
                detail={[when(check), check.note].filter(Boolean).join(', ')}
                onPress={() => router.push({ pathname: '/apgar-check', params: { id: check.id } })}
              />
            ))}
          </View>
          {newest.length > SHOWN && (
            <LinkButton title={showAll ? t('Show less') : t('Show all ({n})', { n: newest.length })} onPress={() => setShowAll(!showAll)} />
          )}
        </>
      )}
    </Section>
  );
}
