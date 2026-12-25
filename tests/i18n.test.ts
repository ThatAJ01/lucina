import { afterEach, describe, expect, it } from 'vitest';

import { formatAge, timeAgo } from '@/domain/dates';
import { formatPercentile } from '@/domain/growth';
import { insights } from '@/domain/insights';
import { checkupReport } from '@/domain/report';
import { formatQuantity, parseQuantity, toInput } from '@/domain/units';
import { count, setLanguage, t, tKnown } from '@/i18n';
import { cs } from '@/i18n/cs';
import { PLURALS } from '@/i18n/plurals';
import { sk } from '@/i18n/sk';

import { makeChild, makeEntry } from './helpers/records';

afterEach(() => setLanguage('en'));

const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(([name]) => name).sort();

describe('translations', () => {
  // The name of the child is left out where Czech and Slovak would have to inflect it.
  const withoutName = (names: string[]) => names.filter((name) => name !== '{name}');

  it.each([['Czech', cs], ['Slovak', sk]])('keeps every value in %s', (_name, messages) => {
    for (const [key, text] of Object.entries(messages)) {
      expect(text.trim(), key).not.toBe('');
      expect(text, key).not.toContain('##');
      expect(withoutName(placeholders(text)), key).toEqual(withoutName(placeholders(key)));
    }
  });

  it('has every plural form', () => {
    for (const [key, forms] of Object.entries(PLURALS)) {
      expect([forms.en.length, forms.cs.length, forms.sk.length], key).toEqual([2, 3, 3]);
    }
  });

  it('falls back to English', () => {
    expect(t('L##left')).toBe('L');
    expect(t('Next: {title}, {day}', { title: 'Checkup', day: 'Today' })).toBe('Next: Checkup, Today');
    expect(tKnown('written by the user')).toBe('written by the user');
  });
});

describe('Czech and Slovak', () => {
  it('uses the right form after a number', () => {
    setLanguage('cs');
    expect([1, 2, 5, 22].map((n) => count('days', n))).toEqual(['1 den', '2 dny', '5 dní', '22 dní']);
    expect(formatAge('2026-03-01', '2026-03-23')).toBe('3 týdny, 1 den');
    expect(timeAgo('2026-03-01T10:00:00Z', new Date('2026-03-03T11:00:00Z'))).toBe('před 2 dny');
    setLanguage('sk');
    expect(formatAge('2026-03-01', '2026-03-06')).toBe('5 dní');
    expect(formatAge('2025-03-01', '2026-06-19')).toBe('1 rok, 3 mesiace, 2 týždne, 4 dni');
    expect(formatAge('2021-03-01', '2026-08-01')).toBe('5 rokov, 5 mesiacov');
    expect(formatPercentile(52)).toBe('52. percentil');
  });

  it('writes and reads a decimal comma', () => {
    setLanguage('sk');
    expect(formatQuantity('weight', 3450, 'metric')).toBe('3,45 kg');
    expect(parseQuantity('weight', toInput('weight', 3450, 'metric'), 'metric')).toEqual({ ok: true, value: 3450 });
  });

  it('warns and reports in the chosen language, also about symptoms logged in English', () => {
    setLanguage('cs');
    const now = new Date('2026-03-10T12:00');
    const entries = [
      makeEntry('temperature', '2026-03-10T10:00', { celsius: 38.2 }),
      makeEntry('symptom', '2026-03-10T10:00', { symptoms: ['Cough'] }),
    ];
    expect(insights(makeChild(), entries, now)[0].title).toBe('Horečka do 3 měsíců věku');
    const report = checkupReport(makeChild(), entries, 'metric', now, 7);
    expect(report).toContain('Kašel');
    expect(report).toContain('38,2 °C');
    expect(report).not.toMatch(/Symptoms|undefined|null|NaN/);
  });
});
