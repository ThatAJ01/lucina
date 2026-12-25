import { formatDuration, MINUTE } from '@/domain/dates';
import { sumSigns } from '@/domain/apgar';
import { milestoneOf } from '@/domain/milestones';
import type { BreastSide, Entry, EntryType, Metric, MilkKind, StoolColor } from '@/domain/types';
import { formatQuantity, type UnitSystem } from '@/domain/units';
import { type MessageKey, t, tKnown } from '@/i18n';
import type { GlyphName } from '@/ui/Glyph';
import type { Tone } from '@/ui/theme';

export const CATALOG: Record<EntryType, { label: MessageKey; glyph: GlyphName; tone: Tone }> = {
  feeding: { label: 'Feeding', glyph: 'bottle', tone: 'feed' },
  sleep: { label: 'Sleep', glyph: 'moon', tone: 'sleep' },
  diaper: { label: 'Diaper', glyph: 'diaper', tone: 'diaper' },
  growth: { label: 'Growth', glyph: 'scale', tone: 'body' },
  temperature: { label: 'Temperature', glyph: 'thermometer', tone: 'body' },
  medication: { label: 'Medicine', glyph: 'drop', tone: 'body' },
  symptom: { label: 'Symptom', glyph: 'plaster', tone: 'body' },
  vaccination: { label: 'Vaccine', glyph: 'syringe', tone: 'body' },
  pumping: { label: 'Pumping', glyph: 'cup', tone: 'feed' },
  activity: { label: 'Activity', glyph: 'rattle', tone: 'own' },
  milestone: { label: 'Milestone', glyph: 'star', tone: 'own' },
  care: { label: 'Care', glyph: 'heart', tone: 'diaper' },
  custom: { label: 'My stat', glyph: 'bars', tone: 'own' },
  apgar: { label: 'Apgar score', glyph: 'heart', tone: 'body' },
};

/** What the log screen has a form for. The Apgar score has a page of its own. */
export type LoggedType = Exclude<EntryType, 'apgar'>;
type BuiltInType = Exclude<LoggedType, 'custom'>;

/** Feeding, sleep and diapers have their own place on the Today screen. These follow in a row. */
export const OTHER_TYPES: readonly BuiltInType[] = [
  'temperature', 'growth', 'medication', 'pumping', 'activity', 'care', 'symptom', 'milestone', 'vaccination',
];

export const isLoggedType = (value: unknown): value is LoggedType =>
  typeof value === 'string' && value !== 'apgar' && Object.keys(CATALOG).includes(value);

export const MILK_LABEL: Record<MilkKind, MessageKey> = { breast_milk: 'Breast milk', formula: 'Formula', mixed: 'Mixed' };
export const STOOL_LABEL: Record<StoolColor, MessageKey> = {
  black: 'Black', green: 'Green', yellow: 'Yellow', brown: 'Brown', red: 'Red', pale: 'Pale or white',
};
const SIDE_LABEL = { left: 'left', right: 'right', both: 'both sides' } as const satisfies Record<BreastSide, MessageKey>;

const join = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(', ');

/** The text of a value, or the value itself when a newer version of the app added it. */
const name = <K extends string>(labels: Record<K, MessageKey>, key: K): string =>
  Object.hasOwn(labels, key) ? t(labels[key]) : key;

export function entryMinutes(entry: Entry): number | null {
  return entry.endAt ? (Date.parse(entry.endAt) - Date.parse(entry.startAt)) / MINUTE : null;
}

/** One title and one line of detail for lists. */
export function describeEntry(
  entry: Entry,
  units: UnitSystem,
  metrics: readonly Metric[],
): { title: string; detail: string } {
  const minutes = entryMinutes(entry);
  const time = minutes != null && formatDuration(minutes);
  const label = t(CATALOG[entry.type].label);
  switch (entry.type) {
    case 'feeding': {
      const { method, side, milk, amountMl, food } = entry.data;
      if (method === 'breast') return { title: t('Breastfeeding'), detail: join(side && name(SIDE_LABEL, side), time) };
      if (method === 'solids') return { title: t('Solid food'), detail: join(food, time) };
      return {
        title: t('Bottle'),
        detail: join(amountMl != null && formatQuantity('volume', amountMl, units), milk && name(MILK_LABEL, milk), time),
      };
    }
    case 'diaper': {
      const { wet, dirty, stoolColor } = entry.data;
      const title = t(wet && dirty ? 'Wet and dirty diaper' : dirty ? 'Dirty diaper' : 'Wet diaper');
      return { title, detail: join(
          dirty && stoolColor && t('Stool: {color}', { color: name(STOOL_LABEL, stoolColor).toLowerCase() }),
        ) };
    }
    case 'growth': {
      const { weightG, lengthMm, headMm } = entry.data;
      return {
        title: label,
        detail: join(
          weightG != null && formatQuantity('weight', weightG, units),
          lengthMm != null && `${t('Length').toLowerCase()} ${formatQuantity('length', lengthMm, units)}`,
          headMm != null && `${t('Head').toLowerCase()} ${formatQuantity('length', headMm, units)}`,
        ),
      };
    }
    case 'temperature':
      return { title: label, detail: formatQuantity('temperature', entry.data.celsius, units) };
    case 'medication':
      return { title: entry.data.name, detail: join(entry.data.dose) };
    case 'symptom':
      return { title: label, detail: join(...entry.data.symptoms.map(tKnown)) };
    case 'pumping':
      return { title: label, detail: join(formatQuantity('volume', entry.data.amountMl, units), time) };
    case 'vaccination':
      return { title: entry.data.name, detail: label };
    case 'activity':
    case 'care':
      return { title: entry.data.name, detail: join(time) };
    case 'milestone': {
      const known = milestoneOf(entry.data.key);
      return { title: known ? t(known.title) : entry.data.name, detail: join(entry.data.about && t('around this day')) };
    }
    case 'sleep':
      return { title: label, detail: join(time) };
    case 'apgar':
      return 'check' in entry.data
        ? { title: t('Apgar check'), detail: t('{total} of 10', { total: sumSigns(entry.data.check) }) }
        : { title: label, detail: entry.data.scores.map((score) => score.total).join(', ') };
    case 'custom': {
      const { metricId, value } = entry.data;
      const metric = metrics.find((m) => m.id === metricId);
      const text = typeof value === 'boolean' ? (value ? t('Yes') : t('No')) : String(value);
      return { title: metric?.name ?? label, detail: [text, metric?.unit].filter(Boolean).join(' ') };
    }
  }
}
