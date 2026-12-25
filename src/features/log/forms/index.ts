import type { LoggedType } from '../catalog';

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
} satisfies Record<LoggedType, unknown>;

/** The log screen treats every form alike, so the draft type is hidden from it. */
export function formFor(type: LoggedType): EntryForm<LoggedType, object> {
  return FORMS[type] as unknown as EntryForm<LoggedType, object>;
}
