import { useState } from 'react';
import { Platform, View } from 'react-native';

import { chooseCalendar, shareAllAsFile, useCalendarStatus } from '@/calendar/calendar-controller';
import { calendarDevice } from '@/calendar/device';
import type { DeviceCalendar } from '@/calendar/device.types';
import { setMeta, useStore, type CalendarSettings } from '@/data/store';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { Icon } from '@/ui/Icon';
import { FormError, Notice } from '@/ui/Notice';
import { Divider, Row, SwitchRow } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useAction } from '@/ui/use-action';

export function CalendarSettingsScreen() {
  const settings = useStore((s) => s.meta.calendar);
  const status = useCalendarStatus();
  const share = useAction();
  const update = (patch: Partial<CalendarSettings>) => setMeta('calendar', { ...settings, ...patch });

  return (
    <Screen
      hero={
        <HeaderBand
          tone="body"
          glyph="calendar"
          title={t('Your calendar')}
          detail={t('See appointments in Google or Apple Calendar')}
        />
      }>
      <Section title={t('What to add')}>
        <View>
          <SwitchRow title={t('Appointments')} value={settings.appointments} onChange={(appointments) => update({ appointments })} />
          <Divider />
          <SwitchRow title={t('Care plan')} detail={t('Repeats daily, with a reminder at each time')} value={settings.routines} onChange={(routines) => update({ routines })} />
          <Divider />
          <SwitchRow title={t('Birthdays and milestones')} detail={t('On each monthly birthday, a reminder of what may begin at that age')} value={settings.milestones} onChange={(milestones) => update({ milestones })} />
          <Divider />
          <SwitchRow title={t('Daily summary')} detail={t('Feeds, sleep and diapers of each finished day')} value={settings.dailySummary} onChange={(dailySummary) => update({ dailySummary })} />
        </View>
      </Section>
      {calendarDevice.supported ? (
        <LiveCalendar selectedId={settings.calendarId} busy={status.busy} />
      ) : (
        <Notice
          level="info"
          title={t('A website cannot change your calendar by itself')}
          detail={t('Open an appointment and send it to Google Calendar, or use the calendar file below for Google, Apple and Outlook.')}
        />
      )}
      <FormError message={status.error} />
      <Section title={t('As a file')}>
        <Text variant="small" color="muted">
          {t('Import it once into Google Calendar, Apple Calendar or Outlook. Later changes are not included.')}
        </Text>
        <Button title={t('Export calendar file')} kind="secondary" icon="calendar-export" busy={share.busy} onPress={() => share.run(() => shareAllAsFile(settings))} />
        <FormError message={share.error} />
      </Section>
    </Screen>
  );
}

function LiveCalendar({ selectedId, busy }: { selectedId: string | null; busy: boolean }) {
  const [calendars, setCalendars] = useState<DeviceCalendar[] | null>(null);
  const { busy: loading, error, run } = useAction();

  const connect = () =>
    run(async () => {
      if (!(await calendarDevice.requestAccess())) {
        throw new Error(t('Calendar access is off. You can allow it for Lucina in your phone settings.'));
      }
      const found = await calendarDevice.listWritable();
      if (found.length === 0) throw new Error(t('No calendar on this phone can be changed. Add an account first.'));
      setCalendars(found);
    });

  return (
    <Section title={t('Keep a calendar up to date')}>
      <Text variant="small" color="muted">
        {Platform.OS === 'ios'
          ? t('For Google Calendar, add your Google account under Settings > Apps > Calendar > Calendar Accounts first.')
          : t('Choose the calendar of your Google account to see the events on all your devices.')}{' '}
        {t('If you both use a shared calendar, turn this on for one of you only.')}
      </Text>
      {calendars && (
        <View>
          {calendars.map((calendar) => (
            <Row
              key={calendar.id}
              title={calendar.title}
              detail={calendar.account}
              onPress={() => void chooseCalendar(calendar.id)}
              end={
                <Icon
                  name={calendar.id === selectedId ? 'radiobox-marked' : 'radiobox-blank'}
                  color={calendar.id === selectedId ? 'primary' : 'muted'}
                />
              }
            />
          ))}
        </View>
      )}
      {!calendars && (
        <Button title={selectedId ? t('Change calendar') : t('Choose a calendar')} icon="calendar-sync-outline" busy={loading} onPress={connect} />
      )}
      {selectedId && (
        <Button title={t('Turn off and remove events')} kind="danger" busy={busy} onPress={() => void chooseCalendar(null)} />
      )}
      <FormError message={error} />
    </Section>
  );
}
