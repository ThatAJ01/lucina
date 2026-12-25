import type { MessageKey } from '@/i18n';

export type Country = 'cz' | 'sk' | 'gb' | 'us' | 'other';

export interface EmergencyLine {
  label: MessageKey;
  /** As people write it. */
  number: string;
  /** What the phone dials. */
  dial: string;
}

/**
 * Checked on 2026-12-24. A change needs a link to the operator's page:
 * CZ poison centre  https://www.vfn.cz/wp-content/uploads/2019/05/tz-vfn-2019-04-09-tis.pdf
 * SK poison centre  https://www.teraz.sk/zdravie/otrava-liekmi-moze-byt-velmi-nebezpe/432469-clanok.html
 * GB                https://www.nhs.uk/conditions/poisoning/
 * US                https://poisonhelp.hrsa.gov/faq/calling-poison-help
 */
export const EMERGENCY: Record<Country, readonly [EmergencyLine, ...EmergencyLine[]]> = {
  cz: [
    { label: 'Ambulance', number: '155', dial: '155' },
    { label: 'Any emergency (EU)', number: '112', dial: '112' },
    { label: 'Poison advice, day and night', number: '+420 224 919 293', dial: '+420224919293' },
  ],
  sk: [
    { label: 'Ambulance', number: '155', dial: '155' },
    { label: 'Any emergency (EU)', number: '112', dial: '112' },
    { label: 'Poison advice, day and night', number: '+421 2 5477 4166', dial: '+421254774166' },
  ],
  gb: [
    { label: 'Ambulance', number: '999', dial: '999' },
    { label: 'NHS advice, also for poisoning', number: '111', dial: '111' },
  ],
  us: [
    { label: 'Ambulance', number: '911', dial: '911' },
    { label: 'Poison advice, day and night', number: '1-800-222-1222', dial: '+18002221222' },
  ],
  other: [{ label: 'Any emergency (EU)', number: '112', dial: '112' }],
};

const US_ZONES =
  /^(America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Indiana\/.+|Kentucky\/.+)|Pacific\/Honolulu)$/;

/**
 * The country a phone is in. Phones set their time zone from the network, while
 * the region is often left as it came: that would show a wrong ambulance number.
 */
export function countryOf(timeZone: string | null | undefined): Country {
  if (timeZone === 'Europe/Prague') return 'cz';
  if (timeZone === 'Europe/Bratislava') return 'sk';
  if (timeZone === 'Europe/London' || timeZone === 'Europe/Belfast') return 'gb';
  return timeZone && US_ZONES.test(timeZone) ? 'us' : 'other';
}

/** Digits and a leading plus: what a phone can dial from text typed by hand. With several numbers, the first. */
export function dialable(phone: string): string {
  const digits = (text: string) => text.trim().replace(/(?!^\+)\D/g, '');
  const [first] = phone.split(/[,;/]|\bext\b/i).map(digits);
  // "02 / 5477 4166" is one number with its area code; "112 / 155" and longer ones are separate.
  const isWhole = first.length >= 6 || /^(1\d\d|911|999)$/.test(first);
  return isWhole ? first : digits(phone);
}
