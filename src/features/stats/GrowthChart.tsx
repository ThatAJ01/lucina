import { useState } from 'react';

import { daysBetween, formatDate, toDateKey } from '@/domain/dates';
import { growthSeries, percentile, formatPercentile, ordinal, referenceCurve, type GrowthMeasure } from '@/domain/growth';
import type { Child, Entry } from '@/domain/types';
import { formatQuantity, toDisplayNumber, unitLabel, type UnitSystem } from '@/domain/units';
import { localNumber, type MessageKey, t } from '@/i18n';
import { LineChart } from '@/ui/charts/LineChart';
import { ChoiceChips } from '@/ui/Chips';
import { Text } from '@/ui/Text';

const MEASURES: { value: GrowthMeasure; label: MessageKey }[] = [
  { value: 'weight', label: 'Weight' },
  { value: 'length', label: 'Length' },
  { value: 'head', label: 'Head' },
];
/** 3rd, 50th and 97th percentile as z-scores. */
const CURVES = [
  { percent: 3, z: -1.88079 },
  { percent: 50, z: 0 },
  { percent: 97, z: 1.88079 },
];
const MONTH = 30.4375;

function ageTicks(lastDay: number) {
  const inWeeks = lastDay <= 91;
  const unit = inWeeks ? 7 : MONTH;
  const total = Math.floor(lastDay / unit);
  const step = Math.ceil(total / 6) || 1;
  return Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => ({
    x: i * step * unit,
    label: i === 0 ? t('Birth') : t(inWeeks ? '{n} wk' : '{n} mo', { n: i * step }),
  }));
}

interface Props {
  child: Child;
  entries: readonly Entry[];
  units: UnitSystem;
}

/** Weight, length or head size against the WHO growth standards. */
export function GrowthChart({ child, entries, units }: Props) {
  const [measure, setMeasure] = useState<GrowthMeasure>('weight');
  const quantity = measure === 'weight' ? 'weight' : 'length';
  const series = growthSeries(child, entries, measure);
  const latest = series.at(-1);
  const name = t(MEASURES.find((m) => m.value === measure)!.label);

  const picker = <ChoiceChips value={measure} onChange={setMeasure} choices={MEASURES.map(({ value, label }) => ({ value, label: t(label) }))} />;
  if (!latest) {
    return (
      <>
        {picker}
        <Text color="muted">{t('Not measured yet. Add it with Growth on the Today screen.')}</Text>
      </>
    );
  }

  const points = series.map((point) => {
    const date = new Date(point.date);
    const dayStart = daysBetween(child.birthDate, toDateKey(date));
    return {
      x: dayStart + (date.getHours() * 60 + date.getMinutes()) / 1440,
      y: toDisplayNumber(quantity, point.value, units),
      label: dayStart === 0 && point === series[0] ? t('At birth') : formatDate(date),
    };
  });
  const lastDay = Math.max(28, points[points.length - 1].x + 7);
  const references = CURVES.map((curve) => ({
    name: ordinal(curve.percent),
    points: referenceCurve(child, measure, curve.z, 0, lastDay).map((p) => ({
      x: p.day,
      y: toDisplayNumber(quantity, p.value, units),
    })),
  })).filter((r) => r.points.length > 0);

  const p = percentile(child, measure, latest.value, toDateKey(new Date(latest.date)));
  return (
    <>
      {picker}
      <LineChart
        key={measure}
        title={t('{name} in {unit}', { name, unit: unitLabel(quantity, units) })}
        summary={[formatQuantity(quantity, latest.value, units), p !== null && formatPercentile(p)].filter(Boolean).join(', ')}
        points={points}
        references={references}
        xDomain={[0, lastDay]}
        xTicks={ageTicks(lastDay)}
        format={(value) => `${localNumber(String(value))} ${unitLabel(quantity, units)}`}
        tone="body"
      />
      <Text variant="small" color="muted">
        {child.sex
          ? t('Dashed lines: WHO growth standards. The trend over several weighings says more than a single value.')
          : t('Set the sex in the profile to compare with the WHO growth standards.')}
      </Text>
    </>
  );
}
