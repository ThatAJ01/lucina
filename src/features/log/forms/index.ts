import type { EntryType } from '@/domain/types';

import { customForm } from './custom';
import { diaperForm } from './diaper';
import { feedingForm } from './feeding';
import type { EntryForm } from './form.types';
import { growthForm, pumpingForm, temperatureForm } from './measurements';
import {
  activityForm,
  careForm,
  medicationForm,
  milestoneForm,
  sleepForm,
  symptomForm,
  vaccinationForm,
} from './named';

const FORMS = {
  feeding: feedingForm,
  sleep: sleepForm,
  diaper: diaperForm,
  growth: growthForm,
  temperature: temperatureForm,
  medication: medicationForm,
  vaccination: vaccinationForm,
  symptom: symptomForm,
  pumping: pumpingForm,
  activity: activityForm,
  milestone: milestoneForm,
  care: careForm,
  custom: customForm,
} satisfies Record<EntryType, unknown>;

/** The log screen treats every form alike, so the draft type is hidden from it. */
export function formFor(type: EntryType): EntryForm<EntryType, object> {
  return FORMS[type] as unknown as EntryForm<EntryType, object>;
}
