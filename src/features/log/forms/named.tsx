import { type MessageKey, t } from '@/i18n';
import { MultiChips, SuggestionChips } from '@/ui/Chips';
import { TextField } from '@/ui/TextField';

import type { EntryForm, FieldsProps, Span } from './form.types';

/** Entries that are little more than a name, with common ones to pick from. */
function namedForm<T extends 'vaccination' | 'activity' | 'milestone' | 'care'>(
  label: MessageKey,
  suggestions: readonly MessageKey[],
  span: Span = 'moment',
): EntryForm<T, { name: string }> {
  function NamedFields({ draft, set }: FieldsProps<{ name: string }>) {
    return (
      <>
        <TextField label={t(label)} value={draft.name} maxLength={120} onChangeText={(name) => set({ name })} />
        <SuggestionChips suggestions={suggestions.map((name) => t(name))} onPick={(name) => set({ name })} />
      </>
    );
  }
  return {
    span: () => span,
    init: (data) => ({ name: data?.name ?? '' }),
    Fields: NamedFields,
    submit: ({ name }) => (name.trim() ? { data: { name: name.trim() } } : { error: t('Fill in: {field}', { field: t(label) }) }),
  };
}

export const vaccinationForm = namedForm<'vaccination'>('Vaccine', [
  'Hepatitis B', 'RSV', 'Rotavirus', '6-in-1', 'Pneumococcal', 'Meningococcal', 'MMR',
]);
export const activityForm = namedForm<'activity'>('Activity', ['Tummy time', 'Skin to skin', 'Walk', 'Play'], 'timer');
export const milestoneForm = namedForm<'milestone'>('Milestone', [
  'First smile', 'Holds head up', 'Laughs', 'Rolls over', 'Sits', 'First tooth',
]);
export const careForm = namedForm<'care'>('What was done', ['Bath', 'Cord care', 'Nails cut', 'Skin care'], 'lasting');

interface MedicationDraft {
  name: string;
  dose: string;
}

function MedicationFields({ draft, set }: FieldsProps<MedicationDraft>) {
  return (
    <>
      <TextField label={t('Medicine')} value={draft.name} maxLength={120} onChangeText={(name) => set({ name })} />
      <SuggestionChips
        suggestions={[t('Vitamin D'), t('Vitamin K'), t('Iron'), t('Paracetamol')]}
        onPick={(name) => set({ name })}
      />
      <TextField
        label={t('Dose')}
        placeholder={t('For example 1 drop')}
        hint={t("Write down what was given. Always follow your doctor's dosing.")}
        value={draft.dose}
        maxLength={80}
        onChangeText={(dose) => set({ dose })}
      />
    </>
  );
}

export const medicationForm: EntryForm<'medication', MedicationDraft> = {
  span: () => 'moment',
  init: (data) => ({ name: data?.name ?? '', dose: data?.dose ?? '' }),
  Fields: MedicationFields,
  submit: ({ name, dose }) => {
    if (!name.trim()) return { error: t('Enter the name of the medicine') };
    return { data: { name: name.trim(), ...(dose.trim() && { dose: dose.trim() }) } };
  },
};

/**
 * Stored in English, so that every phone can show them in its own language.
 * "Yellow skin or eyes" is also read by src/domain/insights.ts.
 */
const SYMPTOMS: readonly MessageKey[] = [
  'Yellow skin or eyes', 'Vomiting', 'Diarrhea', 'Cough', 'Blocked nose', 'Rash',
  'Red or smelly navel', 'Very sleepy', 'Refuses feeds', 'Cries a lot',
];

function SymptomFields({ draft, set }: FieldsProps<{ symptoms: string[] }>) {
  return (
    <MultiChips
      label={t('What you noticed')}
      value={draft.symptoms}
      onChange={(symptoms) => set({ symptoms })}
      choices={SYMPTOMS.map((s) => ({ value: s as string, label: t(s) }))}
    />
  );
}

export const symptomForm: EntryForm<'symptom', { symptoms: string[] }> = {
  span: () => 'moment',
  init: (data) => ({ symptoms: data?.symptoms ?? [] }),
  Fields: SymptomFields,
  submit: ({ symptoms }) =>
    symptoms.length > 0 ? { data: { symptoms } } : { error: t('Choose at least one. Use the note for anything else.') },
};

/** Sleep only has times, and those are part of the screen itself. */
export const sleepForm: EntryForm<'sleep', object> = {
  span: () => 'timer',
  init: () => ({}),
  Fields: () => null,
  submit: () => ({ data: {} }),
};
