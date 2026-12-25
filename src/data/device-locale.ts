import { getCalendars, getLocales } from 'expo-localization';

import { countryOf, type Country } from '@/domain/emergency';
import { setLanguage, toLanguage, type Language } from '@/i18n';

export type LanguageChoice = 'auto' | Language;

/** Switches all texts. "auto" follows the phone. */
export function applyLanguage(choice: LanguageChoice) {
  const [{ languageCode, languageTag }] = getLocales();
  setLanguage(choice === 'auto' ? toLanguage(languageCode) : choice, languageTag);
}

/** Where the phone is, for the emergency numbers. */
export const deviceCountry = (): Country => countryOf(getCalendars()[0].timeZone);
