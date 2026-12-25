import { router } from 'expo-router';

import { useActiveChild, useCanEdit, useRecords, useSees } from '@/data/hooks';
import { atTime, formatDate, formatTime, toDateKey } from '@/domain/dates';
import type { Routine } from '@/domain/types';
import { CATALOG } from '@/features/log/catalog';
import { count, t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { GlyphBadge } from '@/ui/Glyph';
import { Gone } from '@/ui/Gone';
import { Row } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { Panel, Tiles } from '@/ui/wide';

function describe(routine: Routine, today: string): string {
  const times =
    routine.times.length > 4
      ? count('timesADay', routine.times.length)
      : routine.times.map((t) => formatTime(atTime(today, t))).join(', ');
  const until = routine.endDate && (routine.endDate < today ? t('ended') : t('until {date}', { date: formatDate(routine.endDate) }));
  const when = [times, until, routine.autoFrom && t('checks in automatically')].filter(Boolean).join(', ');
  return [when, routine.instructions].filter(Boolean).join('. ');
}

function badge(routine: Routine) {
  const { glyph, tone } = CATALOG[routine.entryType ?? 'care'];
  return { name: glyph, tone };
}

export function RoutinesScreen() {
  const child = useActiveChild();
  const routines = useRecords('routines', child?.id);
  const canEdit = useCanEdit(child?.id);
  const sees = useSees(child?.id);
  const today = toDateKey(new Date());
  if (!sees('plan')) return <Gone message={t('This part is not shared with you.')} />;
  return (
    <Screen
      page
      hero={
        <HeaderBand
          tone="own"
          glyph="list"
          title={t('Care plan')}
          detail={t('What your nurse, midwife or doctor told you to do each day')}
        />
      }
      footer={canEdit && <Button title={t('Add to care plan')} icon="plus" onPress={() => router.push('/routine')} />}>
      <Tiles>
        {[...routines]
          .sort((a, b) => a.title.localeCompare(b.title))
          .map((routine) => (
            <Panel key={routine.id}>
              <Row
                lead={<GlyphBadge {...badge(routine)} size={46} />}
                title={routine.title}
                detail={describe(routine, today)}
                onPress={canEdit ? () => router.push({ pathname: '/routine', params: { id: routine.id } }) : undefined}
              />
            </Panel>
          ))}
      </Tiles>
      {routines.length === 0 && <Text>{t('Nothing in the plan yet.')}</Text>}
    </Screen>
  );
}
