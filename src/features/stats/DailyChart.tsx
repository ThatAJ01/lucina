import { useState } from 'react';

import { formatDate, formatDuration, lastDays, toDateKey } from '@/domain/dates';
import { average, completeDays, dailyStats, type NumericStat } from '@/domain/stats';
import type { Entry } from '@/domain/types';
import { toDisplayNumber, unitLabel, type UnitSystem } from '@/domain/units';
import { localNumber, t } from '@/i18n';
import { ColumnChart } from '@/ui/charts/ColumnChart';
import { ChoiceChips } from '@/ui/Chips';
import type { Tone } from '@/ui/theme';

interface StatView {
  label: string;
  title: string;
  /** From the stored number to the one on the axis. */
  scale: (value: number) => number;
  format: (scaled: number) => string;
  tone: Tone;
}

function viewsFor(units: UnitSystem): Record<NumericStat, StatView> {
  const count: Pick<StatView, 'scale' | 'format'> = {
    scale: (v) => v,
    format: (v) => localNumber(String(Math.round(v * 10) / 10)),
  };
  const volume = unitLabel('volume', units);
  return {
    feeds: { label: t('Feeds'), title: t('Feeds per day'), tone: 'feed', ...count },
    milkMl: {
      label: t('Bottle'),
      tone: 'feed',
      title: t('Bottle per day in {unit}', { unit: volume }),
      scale: (v) => toDisplayNumber('volume', v, units),
      format: (v) => `${localNumber(String(Math.round(v * 10) / 10))} ${volume}`,
    },
    breastMinutes: {
      label: t('Breast'),
      tone: 'feed',
      title: t('Breastfeeding per day in minutes'),
      scale: Math.round,
      format: formatDuration,
    },
    sleepMinutes: {
      label: t('Sleep'),
      tone: 'sleep',
      title: t('Sleep per day in hours'),
      scale: (v) => v / 60,
      format: (v) => formatDuration(v * 60),
    },
    wet: { label: t('Wet'), title: t('Wet diapers per day'), tone: 'diaper', ...count },
    dirty: { label: t('Dirty'), title: t('Dirty diapers per day'), tone: 'diaper', ...count },
  };
}

interface Props {
  entries: readonly Entry[];
  units: UnitSystem;
  days: number;
  now: Date;
}

export function DailyChart({ entries, units, days, now }: Props) {
  const [field, setField] = useState<NumericStat>('feeds');
  const views = viewsFor(units);
  const view = views[field];
  const today = toDateKey(now);
  const stats = dailyStats(entries, lastDays(today, days), now);
  const mean = average(completeDays(stats, today), field);

  return (
    <>
      <ChoiceChips
        value={field}
        onChange={setField}
        choices={(Object.keys(views) as NumericStat[]).map((value) => ({ value, label: views[value].label }))}
      />
      <ColumnChart
        key={`${field}-${days}`}
        title={view.title}
        summary={mean === null ? t('No finished days yet') : t('{value} a day on average', { value: view.format(view.scale(mean)) })}
        columns={stats.map((day) => ({
          tick: String(Number(day.date.slice(8))),
          label: day.date === today ? t('Today so far') : formatDate(day.date),
          value: view.scale(day[field]),
        }))}
        format={view.format}
        tone={view.tone}
      />
    </>
  );
}
