import { parseQuantity, toInput, unitLabel } from '@/domain/units';
import { t } from '@/i18n';
import { NumberField } from '@/ui/TextField';

import type { EntryForm, FieldsProps } from './form.types';

interface GrowthDraft {
  weight: string;
  length: string;
  head: string;
}

function GrowthFields({ draft, set, context: { units } }: FieldsProps<GrowthDraft>) {
  return (
    <>
      <NumberField
        label={t('Weight')}
        suffix={unitLabel('weight', units)}
        value={draft.weight}
        onChangeText={(weight) => set({ weight })}
      />
      <NumberField
        label={t('Length')}
        suffix={unitLabel('length', units)}
        value={draft.length}
        onChangeText={(length) => set({ length })}
      />
      <NumberField
        label={t('Head circumference')}
        hint={t('Fill in only what was measured.')}
        suffix={unitLabel('length', units)}
        value={draft.head}
        onChangeText={(head) => set({ head })}
      />
    </>
  );
}

export const growthForm: EntryForm<'growth', GrowthDraft> = {
  span: () => 'moment',
  init: (data, { units }) => ({
    weight: toInput('weight', data?.weightG, units),
    length: toInput('length', data?.lengthMm, units),
    head: toInput('length', data?.headMm, units),
  }),
  Fields: GrowthFields,
  submit: (draft, { units }) => {
    const weight = parseQuantity('weight', draft.weight, units);
    if (!weight.ok) return { error: `${t('Weight')}: ${weight.error}` };
    const length = parseQuantity('length', draft.length, units);
    if (!length.ok) return { error: `${t('Length')}: ${length.error}` };
    const head = parseQuantity('length', draft.head, units);
    if (!head.ok) return { error: `${t('Head circumference')}: ${head.error}` };
    if (weight.value === undefined && length.value === undefined && head.value === undefined) {
      return { error: t('Enter at least one measurement') };
    }
    return {
      data: {
        ...(weight.value !== undefined && { weightG: weight.value }),
        ...(length.value !== undefined && { lengthMm: length.value }),
        ...(head.value !== undefined && { headMm: head.value }),
      },
    };
  },
};

function TemperatureFields({ draft, set, context: { units } }: FieldsProps<{ value: string }>) {
  return (
    <NumberField
      label={t('Temperature')}
      autoFocus
      suffix={unitLabel('temperature', units)}
      value={draft.value}
      onChangeText={(value) => set({ value })}
    />
  );
}

export const temperatureForm: EntryForm<'temperature', { value: string }> = {
  span: () => 'moment',
  init: (data, { units }) => ({ value: toInput('temperature', data?.celsius, units) }),
  Fields: TemperatureFields,
  submit: (draft, { units }) => {
    const parsed = parseQuantity('temperature', draft.value, units);
    if (!parsed.ok) return { error: parsed.error };
    return parsed.value === undefined ? { error: t('Enter the temperature') } : { data: { celsius: parsed.value } };
  },
};

function PumpingFields({ draft, set, context: { units } }: FieldsProps<{ amount: string }>) {
  return (
    <NumberField
      label={t('Amount')}
      suffix={unitLabel('volume', units)}
      value={draft.amount}
      onChangeText={(amount) => set({ amount })}
    />
  );
}

export const pumpingForm: EntryForm<'pumping', { amount: string }> = {
  span: () => 'lasting',
  init: (data, { units }) => ({ amount: toInput('volume', data?.amountMl, units) }),
  Fields: PumpingFields,
  submit: (draft, { units }) => {
    const parsed = parseQuantity('volume', draft.amount, units);
    if (!parsed.ok) return { error: parsed.error };
    return parsed.value === undefined ? { error: t('Enter the amount') } : { data: { amountMl: parsed.value } };
  },
};
