import { router } from 'expo-router';
import { View } from 'react-native';

import { setMeta, useStore } from '@/data/store';
import { achieved, ageText, birthdayNotice, developmentMonths, timeline } from '@/domain/milestones';
import type { Child, Entry } from '@/domain/types';
import { t } from '@/i18n';
import { LinkButton } from '@/ui/Button';
import { Card, Section } from '@/ui/Card';
import { Text } from '@/ui/Text';
import { Panel } from '@/ui/wide';

import { MilestoneRow } from './MilestoneRow';

const SHOWN = 6;
const open = () => router.push('/milestones');

interface Props {
  child: Child;
  entries: readonly Entry[];
  today: string;
}

/** On the day a child completes another month: what a child may start doing at this age. */
export function BirthdayNotice({ child, entries, today }: Props) {
  const seen = useStore((s) => s.meta.birthdaysSeen);
  const notice = birthdayNotice(child, today, achieved(entries));
  if (!notice || seen[child.id] === notice.months) return null;
  const { months, isToday, milestones } = notice;
  const values = { name: child.name, age: ageText(months) };
  const more = milestones.length - SHOWN;
  return (
    <Card color="primarySoft">
      <Text variant="heading">{isToday ? t('{name} is {age} old today', values) : t('{name} is {age} old now', values)}</Text>
      {milestones.length > 0 && (
        <View>
          <Text>{t('From about this age, a child may start to do this:')}</Text>
          {milestones.slice(0, SHOWN).map((milestone) => <MilestoneRow key={milestone.key} milestone={milestone} />)}
          {more > 0 && <LinkButton title={t('And {n} more', { n: more })} onPress={open} />}
        </View>
      )}
      <Text variant="small" color="muted">
        {t('Every child has their own pace. Earlier or later does not mean better or worse.')}
      </Text>
      <LinkButton title={t('Got it')} onPress={() => setMeta('birthdaysSeen', { ...seen, [child.id]: months })} />
    </Card>
  );
}

/** A few that may come next, with the way to all of them. */
export function MilestonesCard({ child, entries, today }: Props) {
  const { now, next } = timeline(developmentMonths(child, today), achieved(entries));
  // The ones whose usual time ends first are the most likely to happen soon.
  const soon = (now.length > 0 ? [...now].sort((a, b) => a.to - b.to) : next).slice(0, 3);
  if (soon.length === 0) return null;
  return (
    <Panel>
      <Section title={t('Milestones')} action={<LinkButton title={t('See all')} onPress={open} />}>
        <Text variant="small" color="muted">{now.length > 0 ? t('May come now') : t('Later')}</Text>
        <View>
          {soon.map((milestone) => <MilestoneRow key={milestone.key} milestone={milestone} />)}
        </View>
      </Section>
    </Panel>
  );
}
