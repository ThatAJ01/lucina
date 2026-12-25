import { count, isTextOf, type MessageKey, t } from '@/i18n';

import { fromDateKey, monthsAndDays, toDateKey } from './dates';
import { correctionDays } from './growth';
import type { Child, Entry, EntryOf } from './types';

/**
 * What children learn and roughly when, from birth to six years.
 *
 * The ages come from K. Thorová, Vývojová psychologie (chapters on infants,
 * toddlers and preschool children); the wording is our own. `from` and `to` are
 * completed months. The book often names one age only, so every milestone gets
 * a margin: `give` months on both sides, chosen by us, unless the book itself
 * says how early and late it can be (`wide`). `rough` marks what the book only
 * places in the preschool years.
 */
export const AREAS = ['movement', 'hands', 'talking', 'thinking', 'people', 'everyday'] as const;
export type Area = (typeof AREAS)[number];

export interface Milestone {
  key: string;
  area: Area;
  title: MessageKey;
  from: number;
  to: number;
  /** Months on both sides, when the usual margin is too tight. */
  give?: number;
  wide?: readonly [number, number];
  rough?: boolean;
  hint?: MessageKey;
}

const CHOKING: MessageKey = 'Stay close: small things can be swallowed or breathed in.';
const PRESCHOOL = { from: 36, to: 72, rough: true } as const;

const LIST: readonly Milestone[] = [
  // Movement
  { key: 'head-up', area: 'movement', title: 'Holds the head up while on the tummy', from: 2, to: 3 },
  { key: 'props-up', area: 'movement', title: 'Pushes up on the arms while on the tummy', from: 3, to: 6 },
  { key: 'rolls', area: 'movement', title: 'Rolls from back to tummy', from: 6, to: 8 },
  { key: 'sits', area: 'movement', title: 'Sits without support', from: 8, to: 9 },
  { key: 'stands-up', area: 'movement', title: 'Pulls up to stand', from: 8, to: 9 },
  { key: 'crawls', area: 'movement', title: 'Crawls', from: 9, to: 10, hint: 'Some children shuffle on their bottom or skip crawling.' },
  { key: 'walks', area: 'movement', title: 'Walks alone', from: 11, to: 12, wide: [9, 18] },
  { key: 'stairs', area: 'movement', title: 'Climbs stairs while holding on', from: 24, to: 24 },
  { key: 'runs', area: 'movement', title: 'Runs', from: 24, to: 36 },
  { key: 'jumps', area: 'movement', title: 'Jumps', from: 24, to: 36 },
  { key: 'tricycle', area: 'movement', title: 'Rides a tricycle', from: 24, to: 36 },
  { key: 'training-wheels', area: 'movement', title: 'Rides a bike with training wheels', from: 30, to: 36 },
  { key: 'ball', area: 'movement', title: 'Throws and catches a ball', ...PRESCHOOL },
  { key: 'stairs-alternating', area: 'movement', title: 'Climbs stairs one foot after the other', ...PRESCHOOL },
  { key: 'hops', area: 'movement', title: 'Hops on one leg', ...PRESCHOOL },
  // Hands and drawing
  { key: 'grasps', area: 'hands', title: 'Grasps things on purpose', from: 4, to: 5 },
  { key: 'hand-to-hand', area: 'hands', title: 'Passes things from one hand to the other', from: 6, to: 9 },
  { key: 'lets-go', area: 'hands', title: 'Lets go of things on purpose', from: 9, to: 12 },
  { key: 'pincer', area: 'hands', title: 'Picks up tiny things with thumb and finger', from: 9, to: 12, hint: CHOKING },
  { key: 'scribbles', area: 'hands', title: 'Scribbles with a pencil', from: 12, to: 15 },
  { key: 'two-blocks', area: 'hands', title: 'Puts one block on another', from: 15, to: 15 },
  { key: 'into-cup', area: 'hands', title: 'Drops small things into a cup', from: 15, to: 15, hint: CHOKING },
  { key: 'tower', area: 'hands', title: 'Builds a tower of 3 to 6 blocks', from: 18, to: 24 },
  { key: 'into-bottle', area: 'hands', title: 'Gets small things into a narrow bottle', from: 24, to: 24, hint: CHOKING },
  { key: 'line-down', area: 'hands', title: 'Draws upright lines', from: 24, to: 24 },
  { key: 'line-across', area: 'hands', title: 'Draws lines across', from: 30, to: 30 },
  { key: 'names-drawing', area: 'hands', title: 'Says what the scribble is', from: 24, to: 36 },
  { key: 'big-tower', area: 'hands', title: 'Builds a tower of 10 blocks', from: 36, to: 36 },
  { key: 'beads', area: 'hands', title: 'Threads beads', from: 36, to: 36, hint: CHOKING },
  { key: 'circle', area: 'hands', title: 'Copies a circle', from: 36, to: 36 },
  { key: 'scissors', area: 'hands', title: 'Cuts with scissors', ...PRESCHOOL },
  { key: 'one-hand', area: 'hands', title: 'Mostly uses the same hand', from: 36, to: 60 },
  { key: 'person', area: 'hands', title: 'Draws a person', from: 42, to: 60, hint: 'First a head with arms and legs, later with a body.' },
  { key: 'cross', area: 'hands', title: 'Copies a cross', from: 42, to: 54 },
  { key: 'square', area: 'hands', title: 'Copies a square', from: 48, to: 60 },
  { key: 'triangle', area: 'hands', title: 'Copies a triangle', from: 66, to: 66 },
  // Talking
  { key: 'coos', area: 'talking', title: 'Coos', from: 3, to: 5 },
  { key: 'babbles', area: 'talking', title: 'Babbles syllables such as "mamama"', from: 6, to: 8 },
  { key: 'understands-words', area: 'talking', title: 'Understands first words', from: 9, to: 12 },
  { key: 'follows-request', area: 'talking', title: 'Follows a simple request', from: 9, to: 12 },
  { key: 'first-word', area: 'talking', title: 'Says a first word', from: 8, to: 15 },
  { key: 'short-sentences', area: 'talking', title: 'Joins words into short sentences', from: 18, to: 24 },
  { key: 'says-i', area: 'talking', title: 'Says "I" and "mine"', from: 18, to: 24 },
  { key: 'asks', area: 'talking', title: 'Asks questions', from: 24, to: 36 },
  { key: 'sentences', area: 'talking', title: 'Speaks in sentences of several words', from: 36, to: 36 },
  { key: 'rhymes', area: 'talking', title: 'Knows songs and rhymes by heart', ...PRESCHOOL },
  { key: 'tells', area: 'talking', title: 'Tells what happened', ...PRESCHOOL },
  { key: 'all-sounds', area: 'talking', title: 'Says all sounds clearly', from: 72, to: 84 },
  // Thinking and senses
  { key: 'follows-eyes', area: 'thinking', title: 'Follows a moving thing with the eyes', from: 2, to: 3 },
  { key: 'turns-to-sound', area: 'thinking', title: 'Turns the head to a sound', from: 7, to: 9 },
  { key: 'finds-hidden', area: 'thinking', title: 'Looks for a thing you have hidden', from: 8, to: 9 },
  { key: 'picture-book', area: 'thinking', title: 'Points at pictures in a book', from: 18, to: 18 },
  { key: 'solves', area: 'thinking', title: 'Finds a solution without trying everything first', from: 18, to: 21 },
  { key: 'notices-missing', area: 'thinking', title: 'Notices that part of a toy is missing', from: 18, to: 24 },
  { key: 'puzzle', area: 'thinking', title: 'Does a simple puzzle', from: 30, to: 30 },
  { key: 'colors', area: 'thinking', title: 'Knows the basic colors', from: 36, to: 48 },
  { key: 'imagines', area: 'thinking', title: 'Turns one thing into another in play, such as a block into a plane', from: 36, to: 48 },
  { key: 'counts', area: 'thinking', title: 'Counts ten things', ...PRESCHOOL },
  { key: 'shapes', area: 'thinking', title: 'Knows shapes', from: 48, to: 48 },
  { key: 'first-sound', area: 'thinking', title: 'Hears which sound a word begins with', from: 60, to: 60 },
  // People
  { key: 'smiles', area: 'people', title: 'Smiles back at you', from: 1, to: 3 },
  { key: 'answers', area: 'people', title: 'Answers your face and voice', from: 3, to: 6 },
  { key: 'peekaboo', area: 'people', title: 'Enjoys games such as peekaboo', from: 8, to: 9 },
  { key: 'shows', area: 'people', title: 'Shows you things', from: 9, to: 12 },
  { key: 'points', area: 'people', title: 'Points and waves', from: 10, to: 13 },
  { key: 'give-take', area: 'people', title: 'Plays give and take, hide and seek', from: 12, to: 18 },
  { key: 'copies-later', area: 'people', title: 'Copies something seen earlier', from: 14, to: 18 },
  { key: 'mirror', area: 'people', title: 'Recognizes themselves in the mirror', from: 18, to: 24 },
  { key: 'comforts', area: 'people', title: 'Comforts others', from: 18, to: 24 },
  { key: 'plays-beside', area: 'people', title: 'Plays next to other children', from: 18, to: 36 },
  { key: 'pretends', area: 'people', title: 'Feeds a doll or drives a toy car as if it were real', from: 24, to: 24 },
  { key: 'copies-adults', area: 'people', title: 'Copies what adults do', from: 24, to: 24 },
  { key: 'short-goodbye', area: 'people', title: 'Manages a short time without you', from: 24, to: 36 },
  { key: 'plays-with', area: 'people', title: 'Plays with other children', from: 36, to: 36 },
  { key: 'understands-others', area: 'people', title: 'Understands that others think and feel differently', from: 36, to: 60 },
  { key: 'role-play', area: 'people', title: 'Plays roles such as shop or doctor', from: 48, to: 60 },
  { key: 'works-together', area: 'people', title: 'Works with other children towards a goal', from: 48, to: 60 },
  // Everyday skills and teeth
  { key: 'first-tooth', area: 'everyday', title: 'First tooth', from: 5, to: 8, give: 4 },
  { key: 'finger-food', area: 'everyday', title: 'Eats with the fingers', from: 9, to: 12, hint: CHOKING },
  { key: 'spoon', area: 'everyday', title: 'Eats with a spoon', from: 15, to: 18 },
  { key: 'potty', area: 'everyday', title: 'Starts using the potty', from: 18, to: 24 },
  { key: 'fork', area: 'everyday', title: 'Uses a fork', from: 24, to: 30 },
  { key: 'dresses', area: 'everyday', title: 'Takes off and puts on simple clothes', from: 24, to: 36 },
  { key: 'by-myself', area: 'everyday', title: 'Wants to do things alone', from: 27, to: 30 },
  { key: 'milk-teeth', area: 'everyday', title: 'Has all milk teeth', from: 24, to: 36 },
  { key: 'brushes-teeth', area: 'everyday', title: 'Brushes the teeth, with your help', ...PRESCHOOL },
  { key: 'buttons', area: 'everyday', title: 'Does up buttons', from: 60, to: 72 },
  { key: 'laces', area: 'everyday', title: 'Ties shoelaces', from: 60, to: 72 },
  { key: 'adult-tooth', area: 'everyday', title: 'First permanent tooth', from: 60, to: 84 },
];

/** In the order in which they usually come. */
export const MILESTONES: readonly Milestone[] = [...LIST].sort((a, b) => a.from - b.from || a.to - b.to);
const BY_KEY = new Map(MILESTONES.map((milestone) => [milestone.key, milestone]));
export const milestoneOf = (key: string | undefined) => (key === undefined ? undefined : BY_KEY.get(key));

interface Phase {
  title: MessageKey;
  from: number;
  to: number;
}

/** Common at that age, but nothing to achieve. */
export const PHASES: readonly Phase[] = [
  { title: 'Puts everything into the mouth. Keep small things out of reach.', from: 4, to: 18 },
  { title: 'Dribbles and is restless while teeth come through.', from: 5, to: 8 },
  { title: 'Is wary of strangers.', from: 7, to: 9 },
  { title: 'Cries when you leave. This is often strongest at about 15 months.', from: 8, to: 18 },
  { title: 'Throws things to see what happens.', from: 12, to: 18 },
  { title: 'Has outbursts of anger. Big feelings are still hard to control.', from: 18, to: 36 },
  { title: 'Says no a lot and wants to decide.', from: 24, to: 36 },
  { title: 'Asks why, again and again.', from: 36, to: 60 },
  { title: 'Is afraid of monsters and other imagined things.', from: 36, to: 72 },
  { title: 'Trusts strangers easily. Keep an eye on this when you are out.', from: 36, to: 48 },
  { title: 'Writes some letters and numbers mirrored.', from: 48, to: 72 },
];

/** Worth mentioning to the doctor at that age. Shown on request only, and never as a diagnosis. */
export const SIGNS: readonly Phase[] = [
  { title: 'Hardly smiles back or looks into your eyes', from: 3, to: 7 },
  { title: 'Shows little interest in people', from: 3, to: 7 },
  { title: 'Does not turn from the back to the side', from: 4, to: 6 },
  { title: 'Hardly lifts the head and chest on the tummy', from: 4, to: 6 },
  { title: 'Keeps the hands in fists on the tummy', from: 7, to: 9 },
  { title: 'Does not get up on hands and knees', from: 7, to: 9 },
  { title: 'Has no interest in games such as peekaboo', from: 8, to: 9 },
  { title: 'Does not react to being called or to sounds', from: 8, to: 9 },
  { title: 'Moves and gets up much less than before or than expected', from: 10, to: 12 },
  { title: 'Does not show, point or wave', from: 10, to: 13 },
  { title: 'Does not babble', from: 10, to: 13 },
  { title: 'Uses no words, or does not join words at 2 years', from: 18, to: 24 },
  { title: 'Uses no gestures', from: 18, to: 24 },
  { title: 'Does not understand simple requests', from: 18, to: 24 },
  { title: 'Shows no interest in other children or in playing together', from: 18, to: 24 },
  { title: 'Has clear trouble walking', from: 18, to: 24 },
];

export const during = (phases: readonly Phase[], age: number) => phases.filter(({ from, to }) => age >= from && age <= to);

/** Months to allow on both sides. The older the child, the more children differ. */
const giveOf = ({ from, rough, give }: Milestone) =>
  give ?? (rough ? 0 : from < 6 ? 1 : from < 12 ? 2 : from < 24 ? 3 : 6);

/** The earliest and latest completed month that is nothing special. */
export function windowOf(milestone: Milestone): readonly [number, number] {
  if (milestone.wide) return milestone.wide;
  const give = giveOf(milestone);
  return [Math.max(0, milestone.from - give), milestone.to + give];
}

const inYears = (months: number) => months >= 24 && months % 6 === 0;

function amount(months: number, years: boolean): { text: string; number: string } {
  if (!years) return { text: count('months', months), number: String(months) };
  const whole = Math.floor(months / 12);
  if (months % 12 === 0) return { text: count('years', whole), number: String(whole) };
  return { text: count('halfYears', whole), number: `${whole}½` };
}

/** "6–8 months", "2½–3 years". */
export function rangeText(from: number, to: number): string {
  const years = inYears(from) && inYears(to);
  const end = amount(to, years);
  return from === to ? t('about {time}', { time: end.text }) : `${amount(from, years).number}–${end.text}`;
}

/** The usual time and how far around it children differ. */
export function whenText(milestone: Milestone): string {
  const range = rangeText(milestone.from, milestone.to);
  if (milestone.rough) return t('Usually {range}, very different from child to child', { range });
  if (milestone.wide) return t('Usually {range}, for some {wide}', { range, wide: rangeText(...milestone.wide) });
  return t('Usually {range}, give or take {give}', { range, give: count('months', giveOf(milestone)) });
}

/** "9 months", "2 years, 3 months". */
export function ageText(months: number): string {
  if (months < 12) return count('months', months);
  const rest = months % 12;
  return [count('years', Math.floor(months / 12)), rest > 0 && count('months', rest)].filter(Boolean).join(', ');
}

/** Completed months of life, for babies born early counted from the due date until they are two. */
export function developmentMonths(child: Pick<Child, 'birthDate' | 'gestationWeeks'>, dateKey: string): number {
  const { months } = monthsAndDays(child.birthDate, dateKey);
  const early = correctionDays(child);
  if (early === 0 || months >= 24) return months;
  const due = fromDateKey(child.birthDate);
  due.setDate(due.getDate() + early);
  return Math.max(0, monthsAndDays(toDateKey(due), dateKey).months);
}

type MilestoneEntry = EntryOf<'milestone'>;

/** What people could pick before the milestones had keys. The name was stored in the language of that phone. */
const OLD_NAMES: Partial<Record<MessageKey, string>> = {
  'First smile': 'smiles', 'Holds head up': 'head-up', 'Rolls over': 'rolls', Sits: 'sits', 'First tooth': 'first-tooth',
};

export function keyOf(entry: MilestoneEntry): string | undefined {
  if (entry.data.key !== undefined) return entry.data.key;
  const old = (Object.keys(OLD_NAMES) as MessageKey[]).find((name) => isTextOf(entry.data.name, name));
  return old && OLD_NAMES[old];
}

/** The entry for each milestone reached. If two people noted the same one, the earlier day counts. */
export function achieved(entries: readonly Entry[]): Map<string, MilestoneEntry> {
  const found = new Map<string, MilestoneEntry>();
  for (const entry of entries) {
    if (entry.type !== 'milestone' || entry.deletedAt) continue;
    const key = keyOf(entry);
    const other = key === undefined ? undefined : found.get(key);
    if (key !== undefined && (!other || Date.parse(entry.startAt) < Date.parse(other.startAt))) found.set(key, entry);
  }
  return found;
}

export interface Timeline {
  now: Milestone[];
  next: Milestone[];
  /** Their time has passed and nobody noted them. Often just forgotten. */
  open: Milestone[];
}

export function timeline(age: number, done: ReadonlyMap<string, unknown>): Timeline {
  const result: Timeline = { now: [], next: [], open: [] };
  for (const milestone of MILESTONES) {
    if (done.has(milestone.key)) continue;
    const [early, late] = windowOf(milestone);
    result[age < early ? 'next' : age > late ? 'open' : 'now'].push(milestone);
  }
  return result;
}

export const LAST_BIRTHDAY = 72;
/** How long the notice stays when it is not put away. */
const NOTICE_DAYS = 7;

/** The day on which so many months of life are complete. */
export function monthDay(birthDate: string, months: number): string {
  const [y, m, d] = birthDate.split('-').map(Number);
  const last = new Date(y, m - 1 + months + 1, 0).getDate();
  const day = toDateKey(new Date(y, m - 1 + months, Math.min(d, last)));
  // Born on the 31st: the month is complete on the 1st of the next one.
  return monthsAndDays(birthDate, day).months >= months ? day : toDateKey(new Date(y, m - 1 + months, last + 1));
}

/** What usually begins with this month of life and is not reached yet. */
export function beginning(child: Pick<Child, 'birthDate' | 'gestationWeeks'>, months: number, done: ReadonlyMap<string, unknown>) {
  const before = months === 0 ? -1 : developmentMonths(child, monthDay(child.birthDate, months - 1));
  const after = developmentMonths(child, monthDay(child.birthDate, months));
  return MILESTONES.filter(({ key, from }) => from > before && from <= after && !done.has(key));
}

export interface Birthday {
  months: number;
  isToday: boolean;
  milestones: Milestone[];
}

/**
 * The notice for the day a child completes another month, and for a week after.
 * Months in which nothing new begins are left out, real birthdays never are.
 */
export function birthdayNotice(
  child: Pick<Child, 'birthDate' | 'gestationWeeks'>,
  today: string,
  done: ReadonlyMap<string, unknown>,
): Birthday | null {
  if (today < child.birthDate) return null;
  const { months } = monthsAndDays(child.birthDate, today);
  if (months < 1 || months > LAST_BIRTHDAY) return null;
  const day = monthDay(child.birthDate, months);
  const since = Math.round((fromDateKey(today).getTime() - fromDateKey(day).getTime()) / 86_400_000);
  if (since < 0 || since >= NOTICE_DAYS) return null;
  let milestones = beginning(child, months, done);
  if (milestones.length === 0) {
    if (months % 12 !== 0) return null;
    milestones = timeline(developmentMonths(child, today), done).now.slice(0, 5);
  }
  return { months, isToday: since === 0, milestones };
}
