import { describe, expect, it } from 'vitest';

import { apgarBand, emptyDraft, isApgarScore, mainScore, toDrafts, toScores, liveScores, withoutSigns, withSign, withTotal } from '@/domain/apgar';
import { isReadable } from '@/domain/entry-check';
import { checkupReport } from '@/domain/report';
import { completeDays, dailyStats } from '@/domain/stats';

import { makeChild, makeEntry } from './helpers/records';

const signs = { appearance: 1, pulse: 2, grimace: 2, activity: 2, respiration: 2 } as const;

describe('Apgar score', () => {
  it('adds up the signs while they are being chosen', () => {
    let draft = withTotal(emptyDraft, 4);
    const seen: (number | null)[] = [];
    for (const [sign, points] of Object.entries(signs)) {
      draft = withSign(draft, sign as keyof typeof signs, points);
      seen.push(draft.total);
    }
    expect(seen).toEqual([1, 3, 5, 7, 9]);
    expect(withSign(draft, 'appearance', 0).total).toBe(8);
    expect(draft).toMatchObject({ total: 9, signs });
    expect(withTotal(draft, 9).signs).toEqual(signs);
    expect(withTotal(draft, 8)).toEqual({ total: 8, signs: {} });
  });

  it('never turns a subtotal into the total', () => {
    const partial = withSign(withSign(withTotal(emptyDraft, 9), 'pulse', 2), 'grimace', 1);
    expect(liveScores({ 10: withTotal(emptyDraft, 10), 5: partial })).toEqual([
      { minute: 5, total: 3, filled: 2 }, { minute: 10, total: 10, filled: 0 },
    ]);
    expect(toScores({ 5: partial })).toEqual({ unfinished: 5 });
    expect(withoutSigns(partial)).toEqual({ total: 9, signs: {} });
    expect(withoutSigns(withSign(emptyDraft, 'pulse', 2))).toEqual({ total: null, signs: {} });
  });

  it('saves in order of time, also a total of 0, and never half of the signs', () => {
    expect(toScores({ 5: { total: 9, signs }, 1: { total: 0, signs: {} }, 10: { total: null, signs: {} } })).toEqual({
      scores: [{ minute: 1, total: 0 }, { minute: 5, total: 9, signs }],
    });
    expect(toScores({ 5: { total: 9, signs: { pulse: 2 } } })).toEqual({ unfinished: 5 });
    const scores = [{ minute: 1, total: 8 }, { minute: 5, total: 9, signs }];
    expect(toScores(toDrafts(scores))).toEqual({ scores });
  });

  it('groups totals the usual way and explains 5 minutes first', () => {
    expect([0, 3, 4, 6, 7, 10].map(apgarBand)).toEqual(['low', 'low', 'lower', 'lower', 'usual', 'usual']);
    expect(mainScore([{ minute: 1, total: 5 }, { minute: 5, total: 9 }, { minute: 10, total: 10 }])?.minute).toBe(5);
    expect(mainScore([{ minute: 1, total: 5 }])?.minute).toBe(1);
  });

  it('skips broken scores instead of showing them', () => {
    const entry = (scores: unknown) => makeEntry('apgar', '2026-03-01T00:00', { scores } as never);
    expect(isReadable(entry([{ minute: 5, total: 9, signs }]))).toBe(true);
    for (const bad of [null, [{ minute: 5, total: 11 }], [{ minute: 5 }], [{ minute: 5, total: 9, signs: { pulse: 2 } }], ['x']]) {
      expect(isReadable(entry(bad)), JSON.stringify(bad)).toBe(false);
    }
    expect(isApgarScore({ minute: 5, total: 9.5 })).toBe(false);
  });

  it('goes into the report but does not make the day of birth a tracked day', () => {
    const entry = makeEntry('apgar', '2026-03-01T00:00', { scores: [{ minute: 1, total: 8 }, { minute: 5, total: 9 }] });
    const now = new Date('2026-03-03T12:00');
    expect(completeDays(dailyStats([entry], ['2026-03-01'], now), '2026-03-03')).toEqual([]);
    const report = checkupReport(makeChild(), [], 'metric', now, 7, undefined, entry.data.scores);
    expect(report).toContain('Apgar score: 8 (1 min), 9 (5 min)');
  });
});
