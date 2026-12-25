import { router } from 'expo-router';
import { useState } from 'react';

import type { RoutineOccurrence } from '@/domain/routines';
import { RoutineChecklist } from '@/features/routines/RoutineChecklist';
import { t } from '@/i18n';
import { LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { GlyphBadge } from '@/ui/Glyph';
import { Row } from '@/ui/Rows';
import { Text } from '@/ui/Text';

interface Props {
  plan: readonly RoutineOccurrence[];
  now: Date;
  canEdit: boolean;
}

/** What matters now: the latest open items and the next ones. The whole day is one tap away. */
function around(plan: readonly RoutineOccurrence[], now: Date): RoutineOccurrence[] {
  const open = plan.filter((occurrence) => !occurrence.doneBy);
  return [...open.filter((o) => o.at <= now).slice(-2), ...open.filter((o) => o.at > now).slice(0, 2)];
}

export function TodayPlan({ plan, now, canEdit }: Props) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? plan : around(plan, now);
  const done = plan.filter((occurrence) => occurrence.doneBy).length;

  if (plan.length === 0) {
    return (
      <Section title={t('Care plan')}>
        <Row
          lead={<GlyphBadge name="list" tone="own" size={46} />}
          title={t('What did the nurse tell you?')}
          detail={t('Write it down here, such as feeding every 3 hours, and tick it off each day.')}
          onPress={canEdit ? () => router.push('/routine') : undefined}
        />
      </Section>
    );
  }
  return (
    <Section
      title={t('Care plan')}
      action={canEdit && <LinkButton title={t('Edit')} onPress={() => router.push('/routines')} />}>
      <Text color="muted">{done === plan.length ? t('All done for today') : t('{done} of {total} done today', { done, total: plan.length })}</Text>
      {shown.length > 0 && <RoutineChecklist occurrences={shown} now={now} canEdit={canEdit} />}
      {(showAll || shown.length < plan.length) && (
        <LinkButton title={showAll ? t('Show less') : t('Show the whole day')} onPress={() => setShowAll(!showAll)} />
      )}
    </Section>
  );
}
