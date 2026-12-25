import { parseNumber } from '@/domain/units';
import { t } from '@/i18n';
import { ChoiceChips } from '@/ui/Chips';
import { NumberField, TextField } from '@/ui/TextField';

import type { EntryForm, FieldsProps } from './form.types';

interface Draft {
  text: string;
  yes: boolean;
}

function Fields({ draft, set, context: { metric } }: FieldsProps<Draft>) {
  if (!metric) return null;
  if (metric.kind === 'yesno') {
    return (
      <ChoiceChips
        label={metric.name}
        value={draft.yes ? 'yes' : 'no'}
        onChange={(value) => set({ yes: value === 'yes' })}
        choices={[
          { value: 'yes', label: t('Yes') },
          { value: 'no', label: t('No') },
        ]}
      />
    );
  }
  const Field = metric.kind === 'number' ? NumberField : TextField;
  return (
    <Field
      label={metric.name}
      suffix={metric.unit || undefined}
      value={draft.text}
      maxLength={500}
      onChangeText={(text) => set({ text })}
    />
  );
}

/** A value for a measurement the family defined themselves. */
export const customForm: EntryForm<'custom', Draft> = {
  span: () => 'moment',
  init: (data) => ({
    text: data == null || typeof data.value === 'boolean' ? '' : String(data.value),
    yes: typeof data?.value === 'boolean' ? data.value : true,
  }),
  Fields,
  submit: (draft, { metric }) => {
    if (!metric) return { error: t('This stat no longer exists') };
    if (metric.kind === 'yesno') return { data: { metricId: metric.id, value: draft.yes } };
    if (metric.kind === 'text') {
      const value = draft.text.trim();
      return value ? { data: { metricId: metric.id, value } } : { error: t('Enter something first') };
    }
    const value = parseNumber(draft.text);
    return value === null ? { error: t('Enter a number') } : { data: { metricId: metric.id, value } };
  },
};
