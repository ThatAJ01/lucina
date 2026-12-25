import { APGAR_SIGNS, type ApgarPoints, type ApgarSign } from '@/domain/apgar';
import { t } from '@/i18n';
import { ChoiceChips } from '@/ui/Chips';

import type { SignTexts } from './labels';

interface Props {
  texts: SignTexts;
  signs: Partial<Record<ApgarSign, ApgarPoints>>;
  onChange: (sign: ApgarSign, points: ApgarPoints) => void;
}

/** One tap for each of the five signs. */
export function ApgarSignPicker({ texts, signs, onChange }: Props) {
  return APGAR_SIGNS.map((sign) => (
    <ChoiceChips
      key={sign}
      label={t(texts[sign].label)}
      value={signs[sign]}
      onChange={(points) => onChange(sign, points)}
      choices={texts[sign].points.map((text, points) => ({ value: points as ApgarPoints, label: `${points}: ${t(text)}` }))}
    />
  ));
}
