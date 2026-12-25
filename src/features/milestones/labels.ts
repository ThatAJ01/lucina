import { formatDate } from '@/domain/dates';
import type { Area } from '@/domain/milestones';
import type { EntryOf } from '@/domain/types';
import { type MessageKey, t } from '@/i18n';
import type { GlyphName } from '@/ui/Glyph';
import type { Tone } from '@/ui/theme';

export const AREA: Record<Area, { label: MessageKey; glyph: GlyphName; tone: Tone }> = {
  movement: { label: 'Movement', glyph: 'bird', tone: 'diaper' },
  hands: { label: 'Hands and drawing', glyph: 'rattle', tone: 'feed' },
  talking: { label: 'Talking', glyph: 'dots', tone: 'sleep' },
  thinking: { label: 'Thinking and senses', glyph: 'star', tone: 'own' },
  people: { label: 'People and play', glyph: 'people', tone: 'body' },
  everyday: { label: 'Everyday skills and teeth', glyph: 'cup', tone: 'feed' },
};

/** The day it was reached, or only the month when nobody remembers the day. */
export const reachedText = (entry: EntryOf<'milestone'>) =>
  entry.data.about
    ? t('Around {date}', { date: formatDate(entry.startAt, { month: 'long', year: 'numeric' }) })
    : formatDate(entry.startAt, { dateStyle: 'medium' });
