/**
 * The Apgar score. Two uses: the scores from the birth record, and checks of
 * the same five signs that a family logs later. The latter are notes, not a
 * medical score, and are never called normal.
 *
 * The Apgar score from the birth record: five signs with 0 to 2 points each,
 * scored at 1 and 5 minutes and, while the total is below 7, every 5 minutes
 * until 20. Sources are listed in src/features/apgar/ApgarMethod.tsx.
 */
export const APGAR_SIGNS = ['appearance', 'pulse', 'grimace', 'activity', 'respiration'] as const;
export type ApgarSign = (typeof APGAR_SIGNS)[number];
export type ApgarPoints = 0 | 1 | 2;

export const APGAR_MINUTES = [1, 5, 10, 15, 20] as const;

export type ApgarSigns = Record<ApgarSign, ApgarPoints>;

export interface ApgarScore {
  /** Minutes after birth. */
  minute: number;
  /** 0 to 10. */
  total: number;
  /** Only when all five were filled in; many records hold just the total. */
  signs?: Record<ApgarSign, ApgarPoints>;
}

/** One minute while it is being filled in. */
export interface ApgarDraft {
  /** Follows every sign that is chosen, so it is a subtotal until all five are. */
  total: number | null;
  signs: Partial<Record<ApgarSign, ApgarPoints>>;
  /** The total that was there before the first sign was chosen. */
  before?: number | null;
}
export type ApgarDrafts = Partial<Record<number, ApgarDraft>>;

export const isComplete = (signs: ApgarDraft['signs']): signs is ApgarSigns =>
  APGAR_SIGNS.every((sign) => signs[sign] !== undefined);
export const sumSigns = (signs: ApgarDraft['signs']) => APGAR_SIGNS.reduce<number>((total, sign) => total + (signs[sign] ?? 0), 0);
export const countSigns = (draft: ApgarDraft) => Object.keys(draft.signs).length;

export const emptyDraft: ApgarDraft = { total: null, signs: {} };

/** The total counts along with every sign. */
export function withSign(draft: ApgarDraft, sign: ApgarSign, points: ApgarPoints): ApgarDraft {
  const signs = { ...draft.signs, [sign]: points };
  return { signs, total: sumSigns(signs), before: countSigns(draft) === 0 ? draft.total : draft.before };
}

/** A total that does not fit the signs replaces them. */
export function withTotal(draft: ApgarDraft, total: number | null): ApgarDraft {
  return { total, signs: total !== null && isComplete(draft.signs) && sumSigns(draft.signs) === total ? draft.signs : {} };
}

/** Back to entering only the total. A subtotal of some signs would be a wrong total, so the earlier one returns. */
export const withoutSigns = (draft: ApgarDraft): ApgarDraft =>
  countSigns(draft) === 0 || isComplete(draft.signs) ? draft : { total: draft.before ?? null, signs: {} };

/** Every minute with something filled in, also while its signs are not complete yet. */
export const liveScores = (drafts: ApgarDrafts): (ApgarScore & { filled: number })[] =>
  Object.entries(drafts)
    .flatMap(([minute, draft]) =>
      draft && draft.total !== null ? [{ minute: Number(minute), total: draft.total, filled: countSigns(draft) }] : [],
    )
    .sort((a, b) => a.minute - b.minute);

export const toDrafts = (scores: readonly ApgarScore[]): ApgarDrafts =>
  Object.fromEntries(scores.map(({ minute, total, signs }) => [minute, { total, signs: signs ?? {} }]));

/** The scores to save, or the minute where only some of the signs were chosen. */
export function toScores(drafts: ApgarDrafts): { scores: ApgarScore[] } | { unfinished: number } {
  const scores: ApgarScore[] = [];
  for (const [key, draft] of Object.entries(drafts)) {
    if (!draft) continue;
    const minute = Number(key);
    if (isComplete(draft.signs)) scores.push({ minute, total: sumSigns(draft.signs), signs: draft.signs });
    else if (Object.keys(draft.signs).length > 0) return { unfinished: minute };
    else if (draft.total !== null) scores.push({ minute, total: draft.total });
  }
  return { scores: scores.sort((a, b) => a.minute - b.minute) };
}

/**
 * Whether a check at home needs help instead of a score: something is missing
 * altogether, or breathing or heart rate are not as they should be.
 */
export function isWorrying(signs: ApgarDraft['signs']): boolean {
  if (Object.values(signs).includes(0) || signs.respiration === 1 || signs.pulse === 1) return true;
  return isComplete(signs) && sumSigns(signs) < 7;
}

export type ApgarBand = 'usual' | 'lower' | 'low';
export const apgarBand = (total: number): ApgarBand => (total >= 7 ? 'usual' : total >= 4 ? 'lower' : 'low');

/** The one to explain first: 5 minutes when there is one, otherwise the latest. */
export const mainScore = (scores: readonly ApgarScore[]): ApgarScore | undefined =>
  scores.find((score) => score.minute === 5) ?? scores.at(-1);

const isPoints = (value: unknown, max: number) => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;

export const isApgarSigns = (value: unknown): value is ApgarSigns =>
  typeof value === 'object' && value !== null &&
  APGAR_SIGNS.every((sign) => isPoints((value as Record<string, unknown>)[sign], 2));

export const isApgarScore = (value: unknown): value is ApgarScore => {
  if (typeof value !== 'object' || value === null) return false;
  const { minute, total, signs } = value as Record<string, unknown>;
  return (
    isPoints(minute, 60) && isPoints(total, 10) &&
    (signs === undefined || isApgarSigns(signs))
  );
};
