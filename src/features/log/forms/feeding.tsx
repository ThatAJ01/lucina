import type { BreastSide, FeedingMethod, MilkKind } from '@/domain/types';
import { parseQuantity, toInput, unitLabel } from '@/domain/units';
import { t } from '@/i18n';
import { ChoiceChips } from '@/ui/Chips';
import { NumberField, TextField } from '@/ui/TextField';

import { MILK_LABEL } from '../catalog';
import type { EntryForm, FieldsProps } from './form.types';

interface Draft {
  method: FeedingMethod;
  side: BreastSide;
  milk: MilkKind;
  amount: string;
  food: string;
}

function Fields({ draft, set, context: { units } }: FieldsProps<Draft>) {
  return (
    <>
      <ChoiceChips
        label={t('How')}
        value={draft.method}
        onChange={(method) => set({ method })}
        choices={[
          { value: 'breast', label: t('Breast') },
          { value: 'bottle', label: t('Bottle') },
          { value: 'solids', label: t('Solids') },
        ]}
      />
      {draft.method === 'breast' && (
        <ChoiceChips
          label={t('Side')}
          value={draft.side}
          onChange={(side) => set({ side })}
          choices={[
            { value: 'left', label: t('Left') },
            { value: 'right', label: t('Right') },
            { value: 'both', label: t('Both sides') },
          ]}
        />
      )}
      {draft.method === 'bottle' && (
        <>
          <ChoiceChips
            label={t('What')}
            value={draft.milk}
            onChange={(milk) => set({ milk })}
            choices={(Object.keys(MILK_LABEL) as MilkKind[]).map((value) => ({ value, label: t(MILK_LABEL[value]) }))}
          />
          <NumberField
            label={t('Amount')}
            suffix={unitLabel('volume', units)}
            value={draft.amount}
            onChangeText={(amount) => set({ amount })}
          />
        </>
      )}
      {draft.method === 'solids' && (
        <TextField label={t('Food')} value={draft.food} maxLength={200} onChangeText={(food) => set({ food })} />
      )}
    </>
  );
}

export const feedingForm: EntryForm<'feeding', Draft> = {
  span: (draft) => (draft.method === 'breast' ? 'timer' : 'lasting'),
  init: (data, { units, previous, method, side }) => {
    const last = previous?.type === 'feeding' ? previous.data : undefined;
    return {
      method: data?.method ?? method ?? last?.method ?? 'breast',
      side: data?.side ?? side ?? 'left',
      milk: data?.milk ?? last?.milk ?? 'formula',
      amount: toInput('volume', data?.amountMl, units),
      food: data?.food ?? '',
    };
  },
  Fields,
  submit: (draft, { units }) => {
    if (draft.method === 'breast') return { data: { method: 'breast', side: draft.side } };
    if (draft.method === 'solids') return { data: { method: 'solids', food: draft.food.trim() } };
    const amount = parseQuantity('volume', draft.amount, units);
    if (!amount.ok) return { error: `${t('Amount')}: ${amount.error}` };
    if (amount.value === undefined) return { error: t('Enter how much your baby drank') };
    return { data: { method: 'bottle', milk: draft.milk, amountMl: amount.value } };
  },
};
