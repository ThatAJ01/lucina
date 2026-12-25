import { useActiveChild, useApgar, useApgarChecks, useCanEdit, useSees } from '@/data/hooks';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Section } from '@/ui/Card';
import { Gone } from '@/ui/Gone';
import { Screen } from '@/ui/Screen';
import { Columns, Panel } from '@/ui/wide';

import { ApgarDials } from './ApgarDials';
import { ApgarForm } from './ApgarForm';
import { ApgarHistory } from './ApgarHistory';
import { ApgarMethod, ApgarSigns } from './ApgarMethod';

/** The score of this baby, and everything a parent may want to know about it. */
export function ApgarScreen() {
  const child = useActiveChild();
  const entry = useApgar(child?.id);
  const checks = useApgarChecks(child?.id);
  const canEdit = useCanEdit(child?.id);
  const sees = useSees(child?.id);
  if (!child) return <Gone />;
  if (!sees('health')) return <Gone message={t('This part is not shared with you.')} />;
  const scores = entry?.data.scores ?? [];
  return (
    <Screen
      page
      hero={
        <HeaderBand
          tone="body"
          glyph="heart"
          title={t('Apgar score')}
          detail={t('In the first minutes after birth, and your own checks later')}
        />
      }>
      <Columns
        main={
          <>
            {(canEdit || checks.length > 0) && (
              <Panel>
                <ApgarHistory checks={checks} canEdit={canEdit} />
              </Panel>
            )}
            {!canEdit && scores.length > 0 && (
              <Panel>
                <Section title={child.name}>
                  <ApgarDials scores={scores} />
                </Section>
              </Panel>
            )}
            {canEdit && (
              <Panel>
                <ApgarForm key={child.id} child={child} entry={entry} />
              </Panel>
            )}
            <Panel>
              <ApgarSigns scores={scores} />
            </Panel>
          </>
        }
        side={<ApgarMethod />}
      />
    </Screen>
  );
}
