import { View } from 'react-native';

import { formatDate, formatTime, fromDateKey, lastDays, toDateKey } from '@/domain/dates';
import type { Entry, EntryOf, Metric } from '@/domain/types';
import { localNumber, t } from '@/i18n';
import { ColumnChart } from '@/ui/charts/ColumnChart';
import { LineChart } from '@/ui/charts/LineChart';
import { Row } from '@/ui/Rows';
import { Text } from '@/ui/Text';

interface Props {
  metric: Metric;
  entries: readonly Entry[];
  days: number;
  now: Date;
}

const byTime = (a: Entry, b: Entry) => Date.parse(a.startAt) - Date.parse(b.startAt);

/** One of the family's own stats: a line for numbers, counts for yes/no, a list for text. */
export function MetricChart({ metric, entries, days, now }: Props) {
  const dates = lastDays(toDateKey(now), days);
  const from = fromDateKey(dates[0]).getTime();
  const own = entries
    .filter((e): e is EntryOf<'custom'> => e.type === 'custom' && e.data.metricId === metric.id)
    .filter((e) => Date.parse(e.startAt) >= from)
    .sort(byTime);
  const latest = own.at(-1);

  if (!latest) {
    return (
      <View>
        <Text variant="label">{metric.name}</Text>
        <Text color="muted">{t('Nothing logged in this period.')}</Text>
      </View>
    );
  }
  const format = (value: number) => [localNumber(String(value)), metric.unit].filter(Boolean).join(' ');

  if (metric.kind === 'number') {
    const every = Math.ceil(days / 5);
    return (
      <LineChart
        title={metric.unit ? t('{name} in {unit}', { name: metric.name, unit: metric.unit }) : metric.name}
        summary={format(Number(latest.data.value))}
        points={own.map((e) => ({
          x: Date.parse(e.startAt),
          y: Number(e.data.value),
          label: `${formatDate(e.startAt)}, ${formatTime(e.startAt)}`,
        }))}
        xDomain={[from, now.getTime()]}
        xTicks={dates
          .filter((_, i) => i % every === 0)
          .map((d) => ({ x: fromDateKey(d).getTime(), label: String(Number(d.slice(8))) }))}
        format={format}
        tone="own"
      />
    );
  }
  if (metric.kind === 'yesno') {
    const yes = own.filter((e) => e.data.value === true);
    return (
      <ColumnChart
        title={t('{name}: yes per day', { name: metric.name })}
        summary={t('{yes}× yes, {no}× no', { yes: yes.length, no: own.length - yes.length })}
        columns={dates.map((date) => ({
          tick: String(Number(date.slice(8))),
          label: formatDate(date),
          value: yes.filter((e) => toDateKey(new Date(e.startAt)) === date).length,
        }))}
        format={String}
        tone="own"
      />
    );
  }
  return (
    <View>
      <Text variant="label">{metric.name}</Text>
      {own.slice(-5).reverse().map((e) => (
        <Row key={e.id} title={String(e.data.value)} detail={`${formatDate(e.startAt)}, ${formatTime(e.startAt)}`} />
      ))}
    </View>
  );
}
