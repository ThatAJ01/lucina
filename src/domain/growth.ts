import { currentLanguage, t } from '@/i18n';

import { daysBetween } from './dates';
import type { Child, Entry, Sex } from './types';
import { WHO_LMS, type Lms } from './who-lms';

export type GrowthMeasure = 'weight' | 'length' | 'head';

export interface GrowthPoint {
  date: string;
  /** Grams for weight, millimetres for length and head. */
  value: number;
}

const DAYS_PER_MONTH = 30.4375;
const FULL_TERM_WEEKS = 37;
/** Newborns lose weight at first, so percentiles only mean something after two weeks. */
const FIRST_PERCENTILE_DAY = 14;

const FIELD = { weight: 'weightG', length: 'lengthMm', head: 'headMm' } as const;
const BIRTH_FIELD = { weight: 'birthWeightG', length: 'birthLengthMm', head: 'birthHeadMm' } as const;
/** From our stored unit to the kg and cm of the WHO tables. */
const TO_WHO = { weight: 1000, length: 10, head: 10 } as const;

/** All measurements in time order, starting with the one at birth. */
export function growthSeries(child: Child, entries: readonly Entry[], measure: GrowthMeasure): GrowthPoint[] {
  const points: GrowthPoint[] = [];
  const atBirth = child[BIRTH_FIELD[measure]];
  if (atBirth != null) points.push({ date: `${child.birthDate}T00:00:00`, value: atBirth });
  const measured = entries
    .flatMap((e) => {
      if (e.type !== 'growth') return [];
      const value = e.data[FIELD[measure]];
      return value == null ? [] : [{ date: e.startAt, value }];
    })
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  return points.concat(measured);
}

/** Babies born before 37 weeks are compared by the age they would be had they been born at 40. */
export function correctionDays(child: Pick<Child, 'gestationWeeks'>): number {
  const weeks = child.gestationWeeks;
  return weeks != null && weeks < FULL_TERM_WEEKS ? (40 - weeks) * 7 : 0;
}

export function lmsAt(measure: GrowthMeasure, sex: Sex, months: number): Lms | null {
  const table: readonly Lms[] = WHO_LMS[measure][sex];
  if (months < 0 || months > table.length - 1) return null;
  const low = Math.floor(months);
  const high = Math.min(low + 1, table.length - 1);
  const mix = (i: 0 | 1 | 2) => table[low][i] + (table[high][i] - table[low][i]) * (months - low);
  return [mix(0), mix(1), mix(2)];
}

export function valueAtZ([l, m, s]: Lms, z: number): number {
  return Math.abs(l) < 1e-9 ? m * Math.exp(s * z) : m * (1 + l * s * z) ** (1 / l);
}

export function zScore([l, m, s]: Lms, value: number): number {
  return Math.abs(l) < 1e-9 ? Math.log(value / m) / s : ((value / m) ** l - 1) / (l * s);
}

/** Standard normal distribution function (Zelen and Severo approximation). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const upper = Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI) * poly;
  return z >= 0 ? 1 - upper : upper;
}

/** WHO percentile from 0 to 100, or null when it cannot or should not be computed. */
export function percentile(child: Child, measure: GrowthMeasure, value: number, onDate: string): number | null {
  if (!child.sex) return null;
  const age = daysBetween(child.birthDate, onDate);
  if (age < FIRST_PERCENTILE_DAY) return null;
  const lms = lmsAt(measure, child.sex, (age - correctionDays(child)) / DAYS_PER_MONTH);
  return lms && normalCdf(zScore(lms, value / TO_WHO[measure])) * 100;
}

export function formatPercentile(p: number): string {
  if (p < 1) return t('below 1st percentile');
  if (p > 99) return t('above 99th percentile');
  return t('{nth} percentile', { nth: ordinal(Math.round(p)) });
}

/** "52nd" in English, "52." in Czech and Slovak. */
export function ordinal(n: number): string {
  if (currentLanguage() !== 'en') return `${n}.`;
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return n + (teen ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'));
}

/** A reference curve in stored units, sampled from day `fromDay` to `toDay` of life. */
export function referenceCurve(child: Child, measure: GrowthMeasure, z: number, fromDay: number, toDay: number) {
  if (!child.sex) return [];
  const shift = correctionDays(child);
  const steps = 24;
  const curve: { day: number; value: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const day = fromDay + ((toDay - fromDay) * i) / steps;
    const lms = lmsAt(measure, child.sex, (day - shift) / DAYS_PER_MONTH);
    if (lms) curve.push({ day, value: valueAtZ(lms, z) * TO_WHO[measure] });
  }
  return curve;
}
