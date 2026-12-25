import { router } from 'expo-router';

import { useApgar, useApgarChecks } from '@/data/hooks';
import { apgarBand, mainScore, sumSigns } from '@/domain/apgar';
import { timeAgo } from '@/domain/dates';
import { t } from '@/i18n';
import { Button, LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { GlyphBadge } from '@/ui/Glyph';
import { Row } from '@/ui/Rows';
import { Text } from '@/ui/Text';
import { useNow } from '@/ui/use-now';
import { Panel } from '@/ui/wide';

import { ApgarDials } from './ApgarDials';
import { BANDS } from './labels';

const open = () => router.push('/apgar');

/** On the Today screen: the score from birth, the latest check, and one tap to add another. */
export function ApgarCard({ childId, canEdit }: { childId: string; canEdit: boolean }) {
  const now = useNow(60_000);
  const scores = useApgar(childId)?.data.scores ?? [];
  const main = mainScore(scores);
  const latest = useApgarChecks(childId)[0];
  if (!main && !latest && !canEdit) return null;
  return (
    <Panel>
      <Section title={t('Apgar score')} action={<LinkButton title={t('What it means')} onPress={open} />}>
        {main && (
          <>
            <ApgarDials scores={scores} />
            <Text variant="small" color="muted">
              {`${t('At {n} min', { n: main.minute })}: ${t(BANDS[apgarBand(main.total)].meaning)}`}
            </Text>
          </>
        )}
        {!main && canEdit && (
          <Row
            lead={<GlyphBadge name="heart" tone="body" size={46} />}
            title={t('Add it from the birth record')}
            detail={t('How your baby did in the first minutes after birth, and what the numbers mean.')}
            onPress={open}
          />
        )}
        {latest && (
          <Row
            title={t('Last check: {total} of 10', { total: sumSigns(latest.data.check) })}
            detail={timeAgo(latest.startAt, now)}
            onPress={open}
          />
        )}
        {canEdit && <Button title={t('New Apgar check')} kind="secondary" icon="plus" onPress={() => router.push('/apgar-check')} />}
      </Section>
    </Panel>
  );
}
