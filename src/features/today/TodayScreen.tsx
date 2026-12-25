import { router } from 'expo-router';

import { useActiveChild, useCanEdit, useRecords, useSees } from '@/data/hooks';
import { useStore } from '@/data/store';
import { fromDateKey, toDateKey } from '@/domain/dates';
import { insights } from '@/domain/insights';
import { developmentMonths } from '@/domain/milestones';
import { occurrencesOn } from '@/domain/routines';
import { ApgarCard } from '@/features/apgar/ApgarCard';
import { AppointmentCard } from '@/features/appointments/AppointmentCard';
import { ChildHeader } from '@/features/child/ChildHeader';
import { EntryList } from '@/features/log/EntryList';
import { BirthdayNotice, MilestonesCard } from '@/features/milestones/TodayMilestones';
import { PinCard } from '@/features/website/PinCard';
import { t } from '@/i18n';
import { LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { Notice } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Toast } from '@/ui/Toast';
import { useNow } from '@/ui/use-now';
import { Columns, Panel, useWide } from '@/ui/wide';

import { DaySky } from './DaySky';
import { KindNote } from './KindNote';
import { LogHills } from './LogHills';
import { MoreToLog } from './MoreToLog';
import { TodayPlan } from './TodayPlan';
import { TodaySummary } from './TodaySummary';

export function TodayScreen() {
  const child = useActiveChild();
  const now = useNow();
  const entries = useRecords('entries', child?.id);
  const routines = useRecords('routines', child?.id);
  const appointments = useRecords('appointments', child?.id);
  const canEdit = useCanEdit(child?.id);
  const sees = useSees(child?.id);
  const wide = useWide();
  const storageError = useStore((s) => s.storageError);
  const hasDamage = useStore((s) => s.hasDamage);
  if (!child) return null;

  const today = toDateKey(now);
  const midnight = fromDateKey(today).getTime();
  const plan = occurrencesOn(routines, entries, today);
  const next = appointments
    .filter((a) => new Date(a.endAt) >= now)
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0];

  const warnings = insights(child, entries, now);
  const isCalm = !storageError && warnings.every((warning) => warning.level !== 'urgent');

  const planAndNext = (
    <>
      {sees('health') && <ApgarCard childId={child.id} canEdit={canEdit} />}
      {sees('moments') && <MilestonesCard child={child} entries={entries} today={today} />}
      {sees('plan') && (canEdit || plan.length > 0) && (
        <Panel>
          <TodayPlan plan={plan} now={now} canEdit={canEdit} />
        </Panel>
      )}
      {next && (
        <Section title={t('Next appointment')}>
          <AppointmentCard appointment={next} today={today} />
        </Section>
      )}
    </>
  );

  return (
    <Screen
      withoutHeader
      page
      overlay={<Toast />}
      hero={
        <>
          <DaySky
            avatar={child.avatar}
            entries={entries}
            now={now}
            showSleep={sees('sleep')}
            // For those who care for the child, and never next to a warning.
            note={canEdit && isCalm && <KindNote ageMonths={developmentMonths(child, today)} />}>
            {wide ? <TodaySummary child={child} entries={entries} now={now} sees={sees} /> : <ChildHeader child={child} today={today} />}
            {storageError && (
              <Notice level="urgent" title={t('Changes could not be saved on this phone')} detail={storageError} />
            )}
            {hasDamage && <Notice level="watch" title={t('Some records on this phone are damaged and were left out.')} />}
            {warnings.map((insight) => (
              <Notice key={insight.id} level={insight.level} title={insight.title} detail={insight.detail}>
                {insight.level === 'urgent' && <LinkButton title={t('Call a doctor')} onPress={() => router.push('/emergency')} />}
              </Notice>
            ))}
          </DaySky>
          <LogHills childId={child.id} entries={entries} canEdit={canEdit} sees={sees} />
        </>
      }>
      <Columns
        main={
          <>
            {sees('moments') && <BirthdayNotice child={child} entries={entries} today={today} />}
            {canEdit && <MoreToLog childId={child.id} />}
            <PinCard hasData />
            {!wide && planAndNext}
            <Panel>
              <Section title={t('So far today')}>
                <EntryList
                  childId={child.id}
                  entries={entries.filter((e) => Date.parse(e.startAt) >= midnight && toDateKey(new Date(e.startAt)) === today)}
                  empty={t('Nothing logged yet today.')}
                />
              </Section>
            </Panel>
          </>
        }
        side={wide && planAndNext}
      />
    </Screen>
  );
}
