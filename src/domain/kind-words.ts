import type { MessageKey } from '@/i18n';

/**
 * Short encouragement for parents. The wording is ours; each one rests on an
 * idea from the page it links to. Nothing here says that a baby is well, and
 * nothing tells parents to be more than they are.
 */
export const KIND_SOURCES = {
  bloom: { name: 'Bloom Psychology', url: 'https://www.bloompsychologynorthaustin.com/blog/good-enough-mothering' },
  winnicott: { name: 'Wikipedia: Good enough parent', url: 'https://en.wikipedia.org/wiki/Good_enough_parent' },
  harvard: { name: 'Harvard Center on the Developing Child', url: 'https://developingchild.harvard.edu/key-concept/serve-and-return/' },
  sleep: { name: 'NHS', url: 'https://www.nhs.uk/baby/support-and-services/sleep-and-tiredness-after-having-a-baby/' },
  crying: { name: 'NHS', url: 'https://www.nhs.uk/baby/caring-for-a-newborn/soothing-a-crying-baby/' },
  psychiatry: { name: 'American Journal of Psychiatry', url: 'https://ajp.psychiatryonline.org/doi/10.1176/appi.ajp.157.9.1375' },
} as const;

export interface KindWord {
  key: string;
  text: MessageKey;
  source: keyof typeof KIND_SOURCES;
  /** Only while the child is younger than this many months. */
  until?: number;
  /** Only between 22:00 and 6:00. */
  atNight?: boolean;
}

export const KIND_WORDS: readonly KindWord[] = [
  { key: 'calm', source: 'bloom', text: 'Nobody stays calm all the time. Being worn out does not make you a bad parent.' },
  { key: 'weeks', source: 'bloom', text: 'Good enough really is enough. It shows over weeks, not in one hard moment.' },
  { key: 'repair', source: 'bloom', text: 'Did something go wrong today? Coming back with a hug matters more than never slipping.' },
  { key: 'no-grade', source: 'bloom', text: 'Today does not need a grade.' },
  { key: 'yourself', source: 'bloom', text: 'Eat something, sit down for a moment. Your needs count too.' },
  { key: 'notice', source: 'bloom', text: 'You noticed what went badly. Notice what you put right, too.' },
  { key: 'no-perfect', source: 'winnicott', text: 'Your child does not need a perfect parent. Small disappointments are part of growing up.' },
  { key: 'ordinary', source: 'winnicott', text: 'Ordinary, loving care is a lot. You are allowed to trust yourself.' },
  { key: 'in-tune', source: 'psychiatry', text: 'You do not have to read every sign. Even in studies, mothers got it right only about a third of the time.' },
  { key: 'small-things', source: 'harvard', text: 'A look, a word, a hug. Each time you answer your baby, you help the brain grow.' },
  { key: 'talking', source: 'harvard', text: 'Telling your baby what you see together already helps them learn to talk.', until: 24 },
  { key: 'tired', source: 'sleep', text: 'Tired? So are most parents of small children. It is not a sign that you are doing badly.', until: 36 },
  { key: 'housework', source: 'sleep', text: 'The housework can wait. If your baby sleeps, you may rest too.', until: 12 },
  { key: 'nap', source: 'sleep', text: 'Letting somebody watch the baby while you nap is a good idea, not a weakness.', until: 12 },
  { key: 'walk', source: 'sleep', text: 'On a tired day, even a short walk can help.' },
  { key: 'night', source: 'sleep', text: 'Up again tonight? It is a phase. With time, babies sleep for longer.', until: 24, atNight: true },
  { key: 'crying', source: 'crying', text: 'All babies cry, some more than others. It is how they talk to you.', until: 12 },
  { key: 'crying-eases', source: 'crying', text: 'The crying is often hardest in the first weeks. By about three months it usually eases.', until: 3 },
  { key: 'angry', source: 'crying', text: 'Many parents feel exhausted or angry at times. Asking for help is nothing to be ashamed of.' },
];

const HOUR = 3_600_000;
/** Not every time Lucina is opened: at night that can be every hour. */
export const KIND_PAUSE = 4 * HOUR;

export interface LastKindWord {
  key: string;
  /** ISO time. */
  at: string;
}

/** The next message, or null while the last one was not long ago. `random` is from 0 up to 1. */
export function nextKindWord(last: LastKindWord | null, ageMonths: number, now: Date, random: number): KindWord | null {
  const since = last ? now.getTime() - Date.parse(last.at) : Infinity;
  // A clock that was set back must not silence them for good.
  if (since >= 0 && since < KIND_PAUSE) return null;
  const isNight = now.getHours() >= 22 || now.getHours() < 6;
  const fitting = KIND_WORDS.filter(
    ({ key, until = Infinity, atNight = false }) => key !== last?.key && ageMonths < until && (!atNight || isNight),
  );
  return fitting[Math.floor(random * fitting.length)] ?? null;
}
