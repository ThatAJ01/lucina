import { describe, expect, it } from 'vitest';

import { KIND_PAUSE, KIND_SOURCES, KIND_WORDS, nextKindWord } from '@/domain/kind-words';

const noon = new Date('2026-06-10T12:00');
const night = new Date('2026-06-10T03:00');
/** Every message that can come up. */
const possible = (age: number, now: Date, last: Parameters<typeof nextKindWord>[0] = null) =>
  new Set(Array.from({ length: 200 }, (_, i) => nextKindWord(last, age, now, i / 200)?.key));

describe('kind words', () => {
  it('have unique keys and secure links', () => {
    expect(new Set(KIND_WORDS.map((w) => w.key)).size).toBe(KIND_WORDS.length);
    for (const { url } of Object.values(KIND_SOURCES)) expect(url).toMatch(/^https:\/\//);
  });

  it('fit the age of the child and the time of day', () => {
    expect(possible(1, noon)).toContain('crying-eases');
    expect(possible(5, noon)).not.toContain('crying-eases');
    expect(possible(1, noon)).not.toContain('night');
    expect(possible(1, night)).toContain('night');
    expect(possible(60, noon).size).toBeGreaterThan(5);
    expect(possible(60, night)).not.toContain('night');
  });

  it('leave some hours of quiet and do not repeat at once', () => {
    const at = (ms: number) => ({ key: 'walk', at: new Date(noon.getTime() - ms).toISOString() });
    expect(nextKindWord(at(KIND_PAUSE - 1000), 1, noon, 0.5)).toBeNull();
    expect(nextKindWord(at(KIND_PAUSE), 1, noon, 0.5)).not.toBeNull();
    expect(possible(1, noon, at(KIND_PAUSE))).not.toContain('walk');
    // The clock was set back.
    expect(nextKindWord(at(-KIND_PAUSE), 1, noon, 0.5)).not.toBeNull();
  });
});
