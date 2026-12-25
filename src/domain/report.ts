import { localNumber, t, tKnown } from '@/i18n';

import { type Sees, seesAll } from './access';
import { type ApgarScore, sumSigns } from './apgar';
import { formatAge, formatDate, formatDuration, toDateKey } from './dates';
import { formatPercentile, percentile, type GrowthMeasure, type GrowthPoint } from './growth';
import { milestoneOf } from './milestones';
import { checkupSummary, type CheckupSummary } from './stats';
import { type Child, type Entry, isApgarCheck } from './types';
import { formatQuantity, unitLabel, type UnitSystem } from './units';

export interface Figure {
  label: string;
  value: string;
  detail: string;
}

function nameOf({ name, key }: { name: string; key?: string }): string {
  const known = milestoneOf(key);
  return known ? t(known.title) : name;
}

const signed = (n: number, digits = 0) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${localNumber(Math.abs(n).toFixed(digits))}`;
const perDay = (n: number) => localNumber(String(Math.round(n * 10) / 10));

function measured(child: Child, measure: GrowthMeasure, point: GrowthPoint): string {
  const p = percentile(child, measure, point.value, toDateKey(new Date(point.date)));
  return [formatDate(point.date), p !== null && formatPercentile(p)].filter(Boolean).join(', ');
}

function weightFigures(child: Child, weight: NonNullable<CheckupSummary['weight']>, units: UnitSystem): Figure[] {
  const figures: Figure[] = [
    {
      label: t('Weight'),
      value: formatQuantity('weight', weight.latestG, units),
      detail: measured(child, 'weight', { date: weight.latestDate, value: weight.latestG }),
    },
  ];
  if (weight.gainPerDay !== null) {
    const grams = units === 'metric' ? `${signed(weight.gainPerDay)} g` : `${signed(weight.gainPerDay / 28.3495, 1)} oz`;
    const change = weight.changeFromBirth;
    figures.push({
      label: t('Weight gain'),
      value: t('{value} a day', { value: grams }),
      detail: change === null ? t('Since the last weighing') : t('{value}% since birth', { value: signed(change, 1) }),
    });
  }
  return figures;
}

/** The base stats for a checkup, ready to show. Averages cover finished, tracked days. */
export function checkupFigures(
  child: Child,
  entries: readonly Entry[],
  units: UnitSystem,
  now: Date,
  periodDays: number,
  /** Without a part there is no figure for it: "0 feeds" would be wrong. */
  sees: Sees = seesAll,
): { figures: Figure[]; trackedDays: number } {
  const s = checkupSummary(child, entries, now, periodDays);
  const figures: Figure[] = [];
  if (s.weight && sees('growth')) figures.push(...weightFigures(child, s.weight, units));
  if (s.length && sees('growth')) {
    figures.push({
      label: t('Length'),
      value: formatQuantity('length', s.length.value, units),
      detail: measured(child, 'length', s.length),
    });
  }
  if (s.head && sees('growth')) {
    figures.push({
      label: t('Head circumference'),
      value: formatQuantity('length', s.head.value, units),
      detail: measured(child, 'head', s.head),
    });
  }
  if (s.feeds !== null && sees('feeding')) figures.push({ label: t('Feeds'), value: perDay(s.feeds), detail: t('a day on average') });
  if (s.milkMl) {
    figures.push({ label: t('From the bottle'), value: formatQuantity('volume', s.milkMl, units), detail: t('a day on average') });
  }
  if (s.breastMinutes) {
    figures.push({ label: t('Breastfeeding'), value: formatDuration(s.breastMinutes), detail: t('a day on average') });
  }
  if (s.wet !== null && sees('diaper')) figures.push({ label: t('Wet diapers'), value: perDay(s.wet), detail: t('a day on average') });
  if (s.dirty !== null && sees('diaper')) figures.push({ label: t('Dirty diapers'), value: perDay(s.dirty), detail: t('a day on average') });
  if (s.sleepMinutes) figures.push({ label: t('Sleep'), value: formatDuration(s.sleepMinutes), detail: t('a day on average') });
  return { figures, trackedDays: s.trackedDays };
}

/** Plain text to send to the doctor or read out at the checkup. */
export function checkupReport(
  child: Child,
  entries: readonly Entry[],
  units: UnitSystem,
  now: Date,
  periodDays: number,
  sees: Sees = seesAll,
  apgar: readonly ApgarScore[] = [],
): string {
  const { figures, trackedDays } = checkupFigures(child, entries, units, now, periodDays, sees);
  const since = now.getTime() - periodDays * 86_400_000;
  const recent = entries
    .filter((e) => Date.parse(e.startAt) >= since)
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));

  const birth = [
    `${t('Born')} ${formatDate(child.birthDate, { dateStyle: 'medium' })}`,
    child.gestationWeeks && t('week {n}', { n: child.gestationWeeks }),
    child.birthWeightG && formatQuantity('weight', child.birthWeightG, units),
    child.birthLengthMm && formatQuantity('length', child.birthLengthMm, units),
  ];
  const fevers = recent.flatMap((e) =>
    e.type === 'temperature' && e.data.celsius >= 38
      ? [`${formatDate(e.startAt)}: ${formatQuantity('temperature', e.data.celsius, units)}`]
      : [],
  );
  const symptoms = recent.flatMap((e) =>
    e.type === 'symptom' ? [`${formatDate(e.startAt)}: ${[...e.data.symptoms.map(tKnown), e.note].filter(Boolean).join(', ')}`] : [],
  );
  const medicines = new Set(
    recent.flatMap((e) => (e.type === 'medication' ? [[e.data.name, e.data.dose].filter(Boolean).join(' ')] : [])),
  );
  const section = (title: string, items: Iterable<string>) => {
    const list = [...items];
    return list.length ? ['', title, ...list.map((item) => `- ${item}`)] : [];
  };

  return [
    `${child.name}, ${formatAge(child.birthDate, toDateKey(now))}`,
    birth.filter(Boolean).join(', '),
    ...(apgar.length ? [`${t('Apgar score')}: ${apgar.map((s) => `${s.total} (${t('{n} min', { n: s.minute })})`).join(', ')}`] : []),
    ...section(
      t('Last {n} days ({tracked} tracked)', { n: periodDays, tracked: trackedDays }),
      figures.map((f) => `${f.label}: ${f.value} (${f.detail})`),
    ),
    ...section(t('Temperature of 38 °C / 100.4 °F or more'), fevers),
    ...section(
      t('Apgar checks by the family'),
      recent.filter(isApgarCheck).map((e) =>
        [`${formatDate(e.startAt)}: ${t('{total} of 10', { total: sumSigns(e.data.check) })}`, e.note].filter(Boolean).join(', ')),
    ),
    ...section(t('Symptoms'), symptoms),
    ...section(
      t('Milestones'),
      recent.flatMap((e) => (e.type === 'milestone' ? [`${formatDate(e.startAt)}: ${nameOf(e.data)}`] : [])),
    ),
    ...section(t('Medicines'), medicines),
    ...section(t('Allergies'), child.allergies ? [child.allergies] : []),
    ...section(t('Conditions and medicines'), child.conditions ? [child.conditions] : []),
    '',
    t('Logged by the family in Lucina. Units: {units}.', {
      units: [unitLabel('weight', units), unitLabel('length', units), unitLabel('volume', units)].join(', '),
    }),
  ].join('\n');
}
