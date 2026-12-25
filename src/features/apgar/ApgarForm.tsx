import { useState } from 'react';

import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord } from '@/data/store';
import {
  APGAR_MINUTES, APGAR_SIGNS, apgarBand, countSigns, emptyDraft, liveScores, toDrafts, toScores, withoutSigns, withSign, withTotal,
} from '@/domain/apgar';
import { fromDateKey } from '@/domain/dates';
import type { BirthApgar, Child } from '@/domain/types';
import { t } from '@/i18n';
import { Button, LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { ChoiceChips } from '@/ui/Chips';
import { FormError, Notice } from '@/ui/Notice';
import { Text } from '@/ui/Text';

import { ApgarDials } from './ApgarDials';
import { ApgarSignPicker } from './ApgarSignPicker';
import { BANDS, SIGNS } from './labels';

const TOTALS = Array.from({ length: 11 }, (_, total) => total);

/** Tap the five signs and the total adds itself up. Records that hold only the total are fine too. */
export function ApgarForm({ child, entry }: { child: Child; entry: BirthApgar | null }) {
  const [drafts, setDrafts] = useState(() => toDrafts(entry?.data.scores ?? []));
  const [minute, setMinute] = useState<number>(1);
  const [showSigns, setShowSigns] = useState(() => entry?.data.scores.some((score) => score.signs) ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const draft = drafts[minute] ?? emptyDraft;
  const live = liveScores(drafts);
  const filled = countSigns(draft);
  const isPartial = filled > 0 && filled < APGAR_SIGNS.length;

  function change(next: typeof draft) {
    setDrafts({ ...drafts, [minute]: next });
    setError(null);
    setSaved(false);
  }

  function save() {
    const result = toScores(drafts);
    if ('unfinished' in result) {
      setMinute(result.unfinished);
      setShowSigns(true);
      return setError(t('At {n} min: choose all five signs, or only the total', { n: result.unfinished }));
    }
    if (result.scores.length === 0) {
      if (!entry) return setError(t('Choose at least one total'));
      deleteRecord('entries', entry.id);
    } else {
      saveRecord('entries', {
        ...(entry ?? newEnvelope(child.id)),
        type: 'apgar',
        startAt: fromDateKey(child.birthDate).toISOString(),
        endAt: null,
        data: { scores: result.scores },
        note: '',
        deletedAt: null,
      });
    }
    setError(null);
    setSaved(true);
  }

  return (
    <Section title={t('From the birth record')}>
      <Text color="muted">{t('Look for a line such as "Apgar 8-9-10" in the hospital report or the child health record.')}</Text>
      {live.length > 0 && <ApgarDials scores={live} />}
      <ChoiceChips
        label={t('Minutes after birth')}
        value={minute}
        onChange={setMinute}
        choices={APGAR_MINUTES.map((value) => {
          const total = drafts[value]?.total;
          const name = t('{n} min', { n: value });
          return { value: value as number, label: total == null ? name : `${name}: ${total}` };
        })}
      />
      <ChoiceChips
        label={t('What your record says')}
        value={showSigns ? 'signs' : 'total'}
        onChange={(next) => {
          // Signs that nobody sees any more must not block saving.
          if (next === 'total' && isPartial) change(withoutSigns(draft));
          setShowSigns(next === 'signs');
        }}
        choices={[{ value: 'signs', label: t('The five signs') }, { value: 'total', label: t('Only the total') }]}
      />
      {!showSigns && (
        <ChoiceChips
          label={t('Total at {n} min', { n: minute })}
          value={draft.total}
          onChange={(total) => change(withTotal(draft, total))}
          choices={[{ value: null as number | null, label: t('Not scored') }, ...TOTALS.map((value) => ({ value, label: String(value) }))]}
        />
      )}
      {showSigns && (
        <ApgarSignPicker texts={SIGNS} signs={draft.signs} onChange={(sign, points) => change(withSign(draft, sign, points))} />
      )}
      {draft.total !== null && (
        <Text accessibilityLiveRegion="polite">
          {isPartial
            ? t('So far {points} of 10, with {n} of 5 signs chosen', { points: draft.total, n: filled })
            : `${t('Total at {n} min', { n: minute })}: ${draft.total}. ${t(BANDS[apgarBand(draft.total)].meaning)}`}
        </Text>
      )}
      {showSigns && draft.total !== null && <LinkButton title={t('Clear this minute')} onPress={() => change(emptyDraft)} />}
      <FormError message={error} />
      {saved && <Notice level="info" title={t('Saved')} />}
      <Button title={t('Save')} onPress={save} />
    </Section>
  );
}
