import type { StoolColor } from '@/domain/types';
import { t } from '@/i18n';
import { ChoiceChips, MultiChips } from '@/ui/Chips';

import { STOOL_LABEL } from '../catalog';
import type { EntryForm, FieldsProps } from './form.types';

interface Draft {
  contents: string[];
  stoolColor: StoolColor | undefined;
}

function Fields({ draft, set }: FieldsProps<Draft>) {
  return (
    <>
      <MultiChips
        label={t('What was in it')}
        value={draft.contents}
        onChange={(contents) => set({ contents })}
        choices={[
          { value: 'wet', label: t('Wet') },
          { value: 'dirty', label: t('Dirty') },
        ]}
      />
      {draft.contents.includes('dirty') && (
        <ChoiceChips
          label={t('Stool color')}
          value={draft.stoolColor}
          onChange={(stoolColor) => set({ stoolColor })}
          choices={(Object.keys(STOOL_LABEL) as StoolColor[]).map((value) => ({ value, label: t(STOOL_LABEL[value]) }))}
        />
      )}
    </>
  );
}

export const diaperForm: EntryForm<'diaper', Draft> = {
  span: () => 'moment',
  init: (data) => ({
    contents: data ? [...(data.wet ? ['wet'] : []), ...(data.dirty ? ['dirty'] : [])] : ['wet'],
    stoolColor: data?.stoolColor,
  }),
  Fields,
  submit: ({ contents, stoolColor }) => {
    const wet = contents.includes('wet');
    const dirty = contents.includes('dirty');
    if (!wet && !dirty) return { error: t('Choose wet, dirty or both') };
    return { data: { wet, dirty, ...(dirty && stoolColor && { stoolColor }) } };
  },
};
