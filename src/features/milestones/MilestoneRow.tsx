import { router } from 'expo-router';

import { type Milestone, whenText } from '@/domain/milestones';
import type { EntryOf } from '@/domain/types';
import { t } from '@/i18n';
import { GlyphBadge } from '@/ui/Glyph';
import { Row } from '@/ui/Rows';

import { AREA, reachedText } from './labels';

/** Opens the page where the day is entered. A check mark shows what was reached. */
export function MilestoneRow({ milestone, entry }: { milestone: Milestone; entry?: EntryOf<'milestone'> }) {
  const { glyph, tone } = AREA[milestone.area];
  return (
    <Row
      lead={<GlyphBadge name={entry ? 'check' : glyph} tone={tone} size={46} />}
      title={t(milestone.title)}
      detail={entry ? reachedText(entry) : whenText(milestone)}
      onPress={() => router.push({ pathname: '/milestone', params: { key: milestone.key } })}
    />
  );
}
