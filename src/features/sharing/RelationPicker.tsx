import { useState } from 'react';

import { isKnownRelation, RELATIONS } from '@/domain/access';
import { t } from '@/i18n';
import { ChoiceChips, SuggestionChips } from '@/ui/Chips';
import { TextField } from '@/ui/TextField';

import { RELATION_LABEL } from './labels';

const OTHER = 'other';

interface Props {
  label: string;
  /** Null until something is chosen. */
  value: string | null;
  onChange: (relation: string) => void;
}

/** Mom, Dad and so on, or the family's own words. */
export function RelationPicker({ label, value, onChange }: Props) {
  const [isOther, setOther] = useState(value !== null && value !== '' && !isKnownRelation(value));
  return (
    <>
      <ChoiceChips
        label={label}
        value={isOther ? OTHER : (value ?? undefined)}
        onChange={(next) => {
          setOther(next === OTHER);
          onChange(next === OTHER ? '' : next);
        }}
        choices={[
          ...RELATIONS.map((relation) => ({ value: relation as string, label: t(RELATION_LABEL[relation]) })),
          { value: OTHER, label: t('Somebody else') },
        ]}
      />
      {isOther && (
        <>
          <TextField label={t('Who is it?')} placeholder={t('For example Aunt Eva')} maxLength={40} value={value ?? ''} onChangeText={onChange} />
          <SuggestionChips
            suggestions={[t('Nanny'), t('Aunt'), t('Uncle'), t('Godmother'), t('Godfather'), t('Midwife')]}
            onPick={onChange}
          />
        </>
      )}
    </>
  );
}
