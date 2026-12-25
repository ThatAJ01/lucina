/** "auto" follows the phone and also turns dark in the evening, for night feeds. */
export type Appearance = 'auto' | 'day' | 'night';
export type Scheme = 'light' | 'dark';

const EVENING = 20;
const MORNING = 6;

export function schemeFor(appearance: Appearance, phone: string | null | undefined, now: Date): Scheme {
  if (appearance !== 'auto') return appearance === 'night' ? 'dark' : 'light';
  const hour = now.getHours();
  return phone === 'dark' || hour >= EVENING || hour < MORNING ? 'dark' : 'light';
}
