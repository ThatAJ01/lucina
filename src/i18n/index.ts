import { cs, type MessageKey } from './cs';
import { PLURALS, type PluralKey } from './plurals';
import { sk } from './sk';

/**
 * Translations. The English text in the code is the key, so screens stay
 * readable; cs.ts and sk.ts hold the other languages. This file has no React
 * and no phone APIs, so rules in src/domain can use it and tests can run it.
 *
 * Texts are looked up while rendering. When the language changes, the root
 * layout builds all screens again, so never call t() at the top of a file.
 */
export type Language = 'en' | 'cs' | 'sk';
export type { MessageKey } from './cs';

export const LANGUAGES: readonly { value: Language; label: string }[] = [
  { value: 'cs', label: 'Čeština' },
  { value: 'sk', label: 'Slovenčina' },
  { value: 'en', label: 'English' },
];

const MESSAGES: Record<Language, Record<MessageKey, string> | null> = { en: null, cs, sk };

let language: Language = 'en';
let locale: string | undefined;

/** `tag` is the phone's own locale, such as "en-US". It only matters for English dates. */
export function setLanguage(next: Language, tag?: string) {
  language = next;
  if (next === 'en') locale = tag?.startsWith('en') ? tag : undefined;
  else locale = next === 'cs' ? 'cs-CZ' : 'sk-SK';
}

export const currentLanguage = () => language;
/** For Intl. Undefined means the phone's default. */
export const currentLocale = () => locale;

export function toLanguage(code: string | null | undefined): Language {
  return code === 'cs' || code === 'sk' ? code : 'en';
}

type Values = Record<string, string | number>;

const fill = (text: string, values: Values = {}) =>
  text.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));

export function t(key: MessageKey, values?: Values): string {
  // "L##left" is "L": the part after ## only tells translators which L is meant.
  return fill(MESSAGES[language]?.[key] ?? key.split('##')[0], values);
}

/** For text that is stored or comes from the server: translated when known, unchanged otherwise. */
export function tKnown(text: string): string {
  const messages = MESSAGES[language] as Record<string, string> | null;
  return messages && Object.hasOwn(messages, text) ? messages[text] : text;
}

/** Whether a stored text is this message, in whatever language it was saved. */
export const isTextOf = (text: string, key: MessageKey) => text === key || text === cs[key] || text === sk[key];

/** Czech and Slovak have a form for 1, one for 2 to 4 and one for the rest. */
function pluralForm(n: number): 0 | 1 | 2 {
  if (n === 1) return 0;
  return language !== 'en' && Number.isInteger(n) && n >= 2 && n <= 4 ? 1 : 2;
}

/** A number with its noun, such as "3 days". */
export function count(key: PluralKey, n: number): string {
  const forms: readonly string[] = PLURALS[key][language];
  return fill(forms[pluralForm(n)] ?? forms[forms.length - 1], { n });
}

/** Decimal comma where people write one. */
export const localNumber = (text: string) => (language === 'en' ? text : text.replace('.', ','));
