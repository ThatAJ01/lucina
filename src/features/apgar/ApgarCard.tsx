import { router } from 'expo-router';

import { useApgar } from '@/data/hooks';
import { apgarBand, mainScore } from '@/domain/apgar';
import { t } from '@/i18n';
import { LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { GlyphBadge } from '@/ui/Glyph';
import { Row } from '@/ui/Rows';
import { Text } from '@/ui/Text';
import { Panel } from '@/ui/wide';

import { ApgarDials } from './ApgarDials';
import { BANDS } from './labels';

const open = () => router.push('/apgar');

/** The score on the Today screen, or an invitation to copy it from the birth record. */
export function ApgarCard({ childId, canEdit }: { childId: string; canEdit: boolean }) {
  const scores = useApgar(childId)?.data.scores ?? [];
  const main = mainScore(scores);
  if (!main && !canEdit) return null;
  return (
    <Panel>
      <Section title={t('Apgar score')} action={main && <LinkButton title={t('What it means')} onPress={open} />}>
        {main ? (
          <>
            <ApgarDials scores={scores} />
            <Text variant="small" color="muted">
              {`${t('At {n} min', { n: main.minute })}: ${t(BANDS[apgarBand(main.total)].meaning)}`}
            </Text>
          </>
        ) : (
          <Row
            lead={<GlyphBadge name="heart" tone="body" size={46} />}
            title={t('Add it from the birth record')}
            detail={t('How your baby did in the first minutes after birth, and what the numbers mean.')}
            onPress={open}
          />
        )}
      </Section>
    </Panel>
  );
}
