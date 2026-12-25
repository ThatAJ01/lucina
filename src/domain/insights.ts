import { count, t } from '@/i18n';

import { isWorrying } from './apgar';
import { daysBetween, lastDays, MINUTE, timeAgo, toDateKey } from './dates';
import { completeDays, dailyStats, weightTrend } from './stats';
import { type Child, type Entry, isApgarCheck } from './types';

/**
 * Plain rules that point out when something logged is worth a call or a
 * question. They mirror common newborn guidance (AAP, NHS, NICE NG75) and are
 * deliberately few. They never say that everything is fine.
 */
export interface Insight {
  id: string;
  level: 'urgent' | 'watch';
  title: string;
  detail: string;
}

const RECENT = 24 * 60 * MINUTE;

export function insights(child: Child, entries: readonly Entry[], now: Date): Insight[] {
  const found: Insight[] = [];
  const today = toDateKey(now);
  const age = daysBetween(child.birthDate, today);
  if (age < 0) return found;

  const recent = entries.filter((e) => {
    const since = now.getTime() - Date.parse(e.startAt);
    return since >= 0 && since <= RECENT;
  });

  // Only the latest: a later check that is fine means that it has passed.
  const check = recent.filter(isApgarCheck).sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt))[0];
  if (check && isWorrying(check.data.check)) {
    found.push({
      id: 'apgar-check', level: 'urgent', title: t('Serious signs in the last Apgar check'),
      detail: t('If your baby is like this now, call the emergency number. If it has passed, call your doctor today.'),
    });
  }

  const temperatures = recent.flatMap((e) => (e.type === 'temperature' ? [e.data.celsius] : []));
  if (temperatures.length > 0) {
    if (age < 91 && Math.max(...temperatures) >= 38) {
      found.push({
        id: 'fever', level: 'urgent', title: t('Fever under 3 months'),
        detail: t('A temperature of 38 °C (100.4 °F) or more at this age needs medical advice right away.'),
      });
    } else if (age < 183 && Math.max(...temperatures) >= 39) {
      found.push({
        id: 'fever', level: 'urgent', title: t('High fever'),
        detail: t('A temperature of 39 °C (102.2 °F) or more under 6 months needs medical advice today.'),
      });
    }
    if (Math.min(...temperatures) < 36) {
      found.push({
        id: 'cold', level: 'urgent', title: t('Low temperature'),
        detail: t('Below 36 °C (96.8 °F). Warm your baby skin to skin, measure again and call your doctor or midwife.'),
      });
    }
  }

  const colors = new Set(recent.flatMap((e) => (e.type === 'diaper' && e.data.dirty ? [e.data.stoolColor] : [])));
  if (colors.has('pale')) {
    found.push({
      id: 'pale-stool', level: 'urgent', title: t('Pale or white stool'),
      detail: t('This can be a sign of a liver problem. Contact your doctor today and keep the diaper or a photo.'),
    });
  }
  if (colors.has('red')) {
    found.push({
      id: 'red-stool', level: 'urgent', title: t('Red stool'),
      detail: t('This may be blood. Contact your doctor and keep the diaper or a photo.'),
    });
  }
  if (colors.has('black') && age >= 5) {
    found.push({
      id: 'black-stool', level: 'urgent', title: t('Black stool after the first days'),
      detail: t('Black is normal only for the first few days. Contact your doctor.'),
    });
  }

  if (recent.some((e) => e.type === 'symptom' && e.data.symptoms.includes('Yellow skin or eyes'))) {
    found.push(
      age < 1
        ? {
            id: 'jaundice', level: 'urgent', title: t('Jaundice in the first 24 hours'),
            detail: t('Yellow skin or eyes this early needs medical advice right away.'),
          }
        : {
            id: 'jaundice', level: 'watch', title: t('Yellow skin or eyes'),
            detail: t('Tell your doctor or midwife today so they can check it.'),
          },
    );
  }

  const weight = weightTrend(child, entries);
  if (weight?.changeFromBirth != null) {
    const measuredAtAge = daysBetween(child.birthDate, toDateKey(new Date(weight.latestDate)));
    if (weight.changeFromBirth <= -10) {
      found.push({
        id: 'weight-loss', level: 'urgent', title: t('More than 10% below birth weight'),
        detail: t('Contact your midwife or doctor about feeding and weight today.'),
      });
    } else if (weight.changeFromBirth < 0 && measuredAtAge >= 14) {
      found.push({
        id: 'birth-weight', level: 'watch', title: t('Not back to birth weight'),
        detail: t('Most babies are back at their birth weight by two weeks. Ask about a weight check.'),
      });
    }
  }

  for (const entry of entries) {
    const minutes = (now.getTime() - Date.parse(entry.startAt)) / MINUTE;
    if (!entry.data.running || minutes < (entry.type === 'feeding' ? 120 : entry.type === 'sleep' ? 720 : 240)) continue;
    found.push({
      id: `timer-${entry.id}`, level: 'watch', title: t('A timer is still running'),
      detail: t('It started {time}. Stop it, then open the entry and correct the end, so the averages stay right.', {
        time: timeAgo(entry.startAt, now),
      }),
    });
  }

  // Yesterday only, and only if it was really tracked: a missing log is not a missing diaper.
  const yesterday = completeDays(dailyStats(entries, lastDays(today, 2), now), today)[0];
  const ageYesterday = age - 1;
  if (yesterday && ageYesterday >= 5 && ageYesterday < 42) {
    if (yesterday.wet > 0 && yesterday.wet < 6) {
      found.push({
        id: 'wet-diapers', level: 'watch', title: count('wetYesterday', yesterday.wet),
        detail: t('At least 6 a day is typical from day 5. If nothing was left out of the log, call your midwife or doctor.'),
      });
    }
    const expected = yesterday.breastFeeds > 0 ? 8 : 6;
    if (yesterday.feeds > 0 && yesterday.feeds < expected) {
      found.push({
        id: 'feeds', level: 'watch', title: count('feedsYesterday', yesterday.feeds),
        detail: t('At least {n} in 24 hours is typical at this age. Mention it if your baby is hard to wake or not gaining.', { n: expected }),
      });
    }
  }

  return found.sort((a, b) => Number(b.level === 'urgent') - Number(a.level === 'urgent'));
}
