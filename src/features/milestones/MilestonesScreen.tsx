import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useActiveChild, useCanEdit, useRecords, useSees } from '@/data/hooks';
import { toDateKey } from '@/domain/dates';
import { correctionDays } from '@/domain/growth';
import {
  achieved, ageText, type Area, AREAS, developmentMonths, during, keyOf, type Milestone, MILESTONES, milestoneOf, PHASES, SIGNS, timeline,
} from '@/domain/milestones';
import type { EntryOf } from '@/domain/types';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button, LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { ChoiceChips } from '@/ui/Chips';
import { GlyphBadge } from '@/ui/Glyph';
import { Gone } from '@/ui/Gone';
import { Row } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useNow } from '@/ui/use-now';
import { Columns, Panel } from '@/ui/wide';

import { AREA, reachedText } from './labels';
import { MilestoneRow } from './MilestoneRow';

const FIRST = 5;

/** What may come now, what comes later and what is done, as a timeline with ranges instead of dates. */
export function MilestonesScreen() {
  const child = useActiveChild();
  const sees = useSees(child?.id);
  const canEdit = useCanEdit(child?.id);
  const entries = useRecords('entries', child?.id);
  const now = useNow(60_000);
  const [area, setArea] = useState<Area | null>(null);
  if (!child) return <Gone />;
  if (!sees('moments')) return <Gone message={t('This part is not shared with you.')} />;

  const age = developmentMonths(child, toDateKey(now));
  const done = achieved(entries);
  const inArea = (list: readonly Milestone[]) => list.filter((milestone) => !area || milestone.area === area);
  const { now: current, next, open } = timeline(age, done);
  const reached = inArea(MILESTONES.filter(({ key }) => done.has(key))).reverse();
  const own = entries
    .filter((e): e is EntryOf<'milestone'> => e.type === 'milestone' && !milestoneOf(keyOf(e)))
    .sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));

  return (
    <Screen
      page
      hero={
        <HeaderBand
          tone="own"
          glyph="star"
          title={t('Milestones')}
          detail={t('What may come when. A range, never a deadline.')}
        />
      }>
      <ChoiceChips<Area | null>
        value={area}
        onChange={setArea}
        choices={[{ value: null, label: t('All') }, ...AREAS.map((value) => ({ value, label: t(AREA[value].label) }))]}
      />
      {correctionDays(child) > 0 && age < 24 && (
        <Text variant="small" color="muted">
          {t('Born early: until two years, the ages are counted from the due date. That is {age} now.', { age: ageText(age) })}
        </Text>
      )}
      <Columns
        main={
          <>
            <List title={t('May come now')} milestones={inArea(current)} done={done} empty={t('Nothing new in this area right now.')} first={12} />
            <List title={t('Later')} milestones={inArea(next)} done={done} />
            <List
              title={t('Earlier, not noted')}
              detail={t('Often just forgotten to note. If your child does not do something here and you wonder about it, ask your doctor at the next visit.')}
              milestones={inArea(open)}
              done={done}
            />
          </>
        }
        side={
          <>
            <List title={t('Reached')} milestones={reached} done={done} empty={t('Tap a milestone to note when it happened.')} />
            {!area && (own.length > 0 || canEdit) && (
              <Panel>
                <Section title={t('Your own moments')}>
                  {own.map((entry) => (
                    <Row
                      key={entry.id}
                      lead={<GlyphBadge name="heart" tone="body" size={46} />}
                      title={entry.data.name}
                      detail={reachedText(entry)}
                      onPress={() => router.push({ pathname: '/log/[type]', params: { type: 'milestone', id: entry.id } })}
                    />
                  ))}
                  {canEdit && (
                    <Button
                      title={t('Add your own')}
                      kind="secondary"
                      icon="plus"
                      onPress={() => router.push({ pathname: '/log/[type]', params: { type: 'milestone' } })}
                    />
                  )}
                </Section>
              </Panel>
            )}
            {!area && (
              <Panel>
                <Section title={t('Reminder on each birthday')}>
                  <Text>{t('Lucina shows on Today what may begin at that age. To be reminded without opening Lucina, add the birthdays to your calendar.')}</Text>
                  <LinkButton title={t('To the calendar settings')} onPress={() => router.push('/calendar-settings')} />
                </Section>
              </Panel>
            )}
            {!area && <Phases age={age} />}
            {!area && <Signs age={age} />}
            <Text variant="small" color="muted">
              {t('Ages from the book Vývojová psychologie by K. Thorová, in our own words. The "give or take" is our own margin, because children differ. This is not a test.')}
            </Text>
          </>
        }
      />
    </Screen>
  );
}

interface ListProps {
  title: string;
  detail?: string;
  milestones: readonly Milestone[];
  done: ReadonlyMap<string, EntryOf<'milestone'>>;
  /** Without this text, an empty list is left out. */
  empty?: string;
  first?: number;
}

function List({ title, detail, milestones, done, empty, first = FIRST }: ListProps) {
  const [showAll, setShowAll] = useState(false);
  if (milestones.length === 0 && !empty) return null;
  return (
    <Panel>
      <Section title={title}>
        {detail && <Text variant="small" color="muted">{detail}</Text>}
        {milestones.length === 0 && <Text color="muted">{empty}</Text>}
        <View>
          {(showAll ? milestones : milestones.slice(0, first)).map((milestone) => (
            <MilestoneRow key={milestone.key} milestone={milestone} entry={done.get(milestone.key)} />
          ))}
        </View>
        {milestones.length > first && (
          <LinkButton
            title={showAll ? t('Show less') : t('Show all ({n})', { n: milestones.length })}
            onPress={() => setShowAll(!showAll)}
          />
        )}
      </Section>
    </Panel>
  );
}

function Phases({ age }: { age: number }) {
  const phases = during(PHASES, age);
  if (phases.length === 0) return null;
  return (
    <Panel>
      <Section title={t('Also common at this age')}>
        {phases.map(({ title }) => <Text key={title}>{t(title)}</Text>)}
      </Section>
    </Panel>
  );
}

/** Closed at first, so that nobody is frightened by a list they did not ask for. */
function Signs({ age }: { age: number }) {
  const [open, setOpen] = useState(false);
  const signs = during(SIGNS, age);
  return (
    <Panel>
      <Section title={t('When to talk to the doctor')}>
        <Text>
          {t('Always when you are worried, or when your child loses something they could already do.')}
        </Text>
        {signs.length > 0 && (
          <LinkButton title={open ? t('Show less') : t('What to mention at this age')} onPress={() => setOpen(!open)} />
        )}
        {open && (
          <>
            {signs.map(({ title }) => <Text key={title}>{`• ${t(title)}`}</Text>)}
            <Text variant="small" color="muted">{t('One of these alone does not mean that something is wrong. The doctor sees the whole picture.')}</Text>
          </>
        )}
      </Section>
    </Panel>
  );
}
