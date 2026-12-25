import type { ApgarBand, ApgarSign } from '@/domain/apgar';
import type { MessageKey } from '@/i18n';

export type SignTexts = Record<ApgarSign, { label: MessageKey; points: readonly [MessageKey, MessageKey, MessageKey] }>;

/** What 0, 1 and 2 points stand for. */
export const SIGNS: SignTexts = {
  appearance: { label: 'Skin color', points: ['Blue or pale all over', 'Body pink, hands and feet blue', 'Pink all over'] },
  pulse: { label: 'Heart rate', points: ['No heartbeat', 'Below 100 a minute', '100 or more a minute'] },
  grimace: { label: 'Reflexes', points: ['No reaction', 'Only a grimace', 'Cries, coughs or sneezes'] },
  activity: { label: 'Muscle tone', points: ['Limp', 'Arms and legs slightly bent', 'Moves actively'] },
  respiration: { label: 'Breathing', points: ['Not breathing', 'Slow or irregular', 'Strong cry'] },
};

/** For checks at home: a baby that is well does not cry all the time, and nobody should pinch it. */
export const HOME_SIGNS: SignTexts = {
  ...SIGNS,
  grimace: { label: 'Reaction to a gentle stroke', points: ['No reaction', 'Weak reaction', 'Reacts clearly'] },
  respiration: { label: 'Breathing', points: ['Not breathing', 'Slow, irregular or hard work', 'Regular and easy'] },
};

export const BANDS: Record<ApgarBand, { range: string; meaning: MessageKey }> = {
  usual: { range: '7–10', meaning: 'The usual range. The baby is coping well with the change after birth.' },
  lower: { range: '4–6', meaning: 'Lower than usual. Some babies need help at first, for example with breathing.' },
  low: { range: '0–3', meaning: 'Low. The baby needed help right away.' },
};
