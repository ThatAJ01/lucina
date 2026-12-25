import { router, type Href } from 'expo-router';

import { useAuth } from '@/data/auth';
import { useActiveChild, useMetrics, useRecords, useSees, useUnits } from '@/data/hooks';
import { chooseLanguage, setMeta, useStore } from '@/data/store';
import { supabase } from '@/data/supabase';
import { useSyncStatus } from '@/data/sync/sync-controller';
import { formatTime, timeAgo } from '@/domain/dates';
import { count, LANGUAGES, t, tKnown } from '@/i18n';
import { Band } from '@/ui/Band';
import { Section } from '@/ui/Card';
import { ChoiceChips } from '@/ui/Chips';
import { GlyphBadge, type GlyphName } from '@/ui/Glyph';
import { Notice } from '@/ui/Notice';
import { Row, SwitchRow } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import type { Tone } from '@/ui/theme';
import { Panel, Tiles, useWide } from '@/ui/wide';

interface LinkProps {
  glyph: GlyphName;
  tone: Tone;
  title: string;
  detail?: string;
  href: Href;
}

function LinkRow({ glyph, tone, title, detail, href }: LinkProps) {
  return (
    <Panel>
      <Row
        lead={<GlyphBadge name={glyph} tone={tone} size={46} />}
        title={title}
        detail={detail}
        onPress={() => router.push(href)}
      />
    </Panel>
  );
}

export function MoreScreen() {
  const child = useActiveChild();
  const wide = useWide();
  const sees = useSees(child?.id);
  const units = useUnits();
  const metrics = useMetrics(child?.id);
  const email = useAuth((s) => s.email);
  const documents = useRecords('documents', child?.id).length;
  const language = useStore((s) => s.meta.language);
  const lastBackupAt = useStore((s) => s.meta.lastBackupAt);
  const appearance = useStore((s) => s.meta.appearance);
  const kindWords = useStore((s) => s.meta.kindWords);
  const calendarOn = useStore((s) => s.meta.calendar.calendarId !== null);
  const memberCount = useStore((s) => s.meta.members.filter((m) => m.childId === child?.id).length);
  const sync = useSyncStatus();
  const pending = useStore((s) => Object.keys(s.dirty).length);
  if (!child) return null;

  const syncText =
    sync.state === 'syncing'
      ? t('syncing')
      : sync.lastSyncedAt
        ? t('up to date at {time}', { time: formatTime(sync.lastSyncedAt) })
        : t('not synced yet');
  const accountText = email ? `${email}, ${syncText}` : supabase ? t('Not signed in') : t('Sharing is not switched on');

  return (
    <Screen withoutHeader page hero={<Band tone="own" glyph="bird" title={wide ? t('Settings') : t("{name}'s nest", { name: child.name })} detail={t('Family, calendar and settings')} />}>
      {email && sync.state === 'error' && (
        <Notice
          level="watch"
          title={t('Not in sync')}
          detail={`${count('changesWaiting', pending)} ${tKnown(sync.error ?? '')}`}
        />
      )}
      {sync.rejected > 0 && (
        <Notice
          level="watch"
          title={count('changesRefused', sync.rejected)}
          detail={t('The server refused them, for example because your access is now view only. They stay on this phone.')}
        />
      )}
      <Tiles>
        <LinkRow glyph="cross" tone="body" title={t('Emergency')} detail={t('Numbers, doctors and what they will ask')} href="/emergency" />
        {sees('moments') && <LinkRow glyph="star" tone="own" title={t('Milestones')} detail={t('What may come when, and what is done')} href="/milestones" />}
        {sees('documents') && <LinkRow glyph="file" tone="diaper" title={t('Documents')} detail={documents ? count('documents', documents) : t('Import reports and records')} href="/documents" />}
        <LinkRow glyph="people" tone="feed" title={t('Share with family')} detail={memberCount > 1 ? count('people', memberCount) : t('Only you so far')} href="/sharing" />
        <LinkRow glyph="calendar" tone="body" title={t('Google or Apple Calendar')} detail={calendarOn ? t('On') : t('Off')} href="/calendar-settings" />
        {sees('plan') && <LinkRow glyph="list" tone="own" title={t('Care plan')} detail={t('Daily instructions from your nurse')} href="/routines" />}
        {sees('stats') && <LinkRow glyph="bars" tone="own" title={t('Your own stats')} detail={metrics.length ? metrics.map((m) => m.name).join(', ') : t('Track something extra')} href="/metrics" />}
        <LinkRow glyph="moon" tone="sleep" title={t('Backup')} detail={lastBackupAt ? t('Last saved {time}', { time: timeAgo(lastBackupAt, new Date()) }) : t('Never saved yet')} href="/backup" />
        <LinkRow glyph="bird" tone="sleep" title={t('Add another child')} href="/child" />
        <LinkRow glyph="heart" tone="body" title={t('Account')} detail={accountText} href="/account" />
      </Tiles>
      <Tiles>
        <Panel>
          <Section title={t('Language')}>
            <ChoiceChips
              value={language}
              onChange={chooseLanguage}
              choices={[{ value: 'auto', label: wide ? t('Automatic') : t('Same as the phone') }, ...LANGUAGES]}
            />
          </Section>
        </Panel>
        <Panel>
          <Section title={t('Look')}>
            <ChoiceChips
              value={appearance}
              onChange={(value) => setMeta('appearance', value)}
              choices={[{ value: 'auto', label: t('Automatic') }, { value: 'day', label: t('Day') }, { value: 'night', label: t('Night') }]}
            />
            {appearance === 'auto' && (
              <Text variant="small" color="muted">{t('Turns dark from 20:00 to 6:00, so night feeds stay dim.')}</Text>
            )}
          </Section>
        </Panel>
        <Panel>
          <Section title={t('Units')}>
            <ChoiceChips
              value={units}
              onChange={(value) => setMeta('unitSystem', value)}
              choices={[{ value: 'metric', label: 'kg, cm, ml, °C' }, { value: 'imperial', label: 'lb, in, fl oz, °F' }]}
            />
          </Section>
        </Panel>
        <Panel>
          <SwitchRow
            title={t('Kind words for parents')}
            detail={t('A short encouragement now and then when you open Lucina')}
            value={kindWords}
            onChange={(value) => setMeta('kindWords', value)}
          />
        </Panel>
      </Tiles>
    </Screen>
  );
}
