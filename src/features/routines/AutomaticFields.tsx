import { canLogItself } from '@/domain/check-ins';
import type { EntryType } from '@/domain/types';
import { t } from '@/i18n';
import { formFor } from '@/features/log/forms';
import type { FormContext } from '@/features/log/forms/form.types';
import { ChoiceChips } from '@/ui/Chips';
import { SwitchRow } from '@/ui/Rows';
import { Text } from '@/ui/Text';

/** Whether and what a routine logs by itself. */
export interface AutomaticDraft {
  on: boolean;
  within: number;
  /** What the log form of this type holds while typing. */
  form: object;
}

/** Only these need more than the title of the routine. */
export const hasFields = (type: EntryType | null) => type === 'feeding' || type === 'diaper' || type === 'pumping';

export const emptyForm = (type: EntryType | null, data: object | null, context: FormContext) =>
  hasFields(type) ? formFor(type!).init(data as never, context) : {};

interface Props {
  type: EntryType | null;
  draft: AutomaticDraft;
  set: (patch: Partial<AutomaticDraft>) => void;
  context: FormContext;
}

export function AutomaticFields({ type, draft, set, context }: Props) {
  if (!canLogItself(type)) {
    return (
      <Text variant="small" color="muted">
        {t('Medicines and measurements cannot check in by themselves. Somebody has to confirm them.')}
      </Text>
    );
  }
  const { Fields } = formFor(type ?? 'care');
  return (
    <>
      <SwitchRow
        title={t('Check in automatically')}
        detail={t('Logged at the planned time without a tap, unless you log it yourself.')}
        value={draft.on}
        onChange={(on) => set({ on })}
      />
      {draft.on && (
        <>
          {hasFields(type) && (
            <Fields
              draft={draft.form}
              set={(patch) => set({ form: { ...draft.form, ...patch } })}
              context={context}
            />
          )}
          <ChoiceChips
            label={t('Give or take')}
            value={draft.within}
            onChange={(within) => set({ within })}
            choices={[5, 10, 15, 30].map((value) => ({ value, label: `± ${value} min` }))}
          />
          <Text variant="small" color="muted">
            {t('If the app is closed at that time, it adds the entry when you next open it, up to 7 days back.')}
          </Text>
        </>
      )}
    </>
  );
}
