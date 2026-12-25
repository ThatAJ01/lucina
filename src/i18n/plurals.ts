import type { Language } from './index';

/** English: one, other. Czech and Slovak: 1, 2 to 4, the rest. */
export const PLURALS = {
  days: {
    en: ['{n} day', '{n} days'],
    cs: ['{n} den', '{n} dny', '{n} dní'],
    sk: ['{n} deň', '{n} dni', '{n} dní'],
  },
  weeks: {
    en: ['{n} week', '{n} weeks'],
    cs: ['{n} týden', '{n} týdny', '{n} týdnů'],
    sk: ['{n} týždeň', '{n} týždne', '{n} týždňov'],
  },
  months: {
    en: ['{n} month', '{n} months'],
    cs: ['{n} měsíc', '{n} měsíce', '{n} měsíců'],
    sk: ['{n} mesiac', '{n} mesiace', '{n} mesiacov'],
  },
  years: {
    en: ['{n} year', '{n} years'],
    cs: ['{n} rok', '{n} roky', '{n} let'],
    sk: ['{n} rok', '{n} roky', '{n} rokov'],
  },
  halfYears: {
    en: ['{n}½ years', '{n}½ years'],
    cs: ['{n}½ roku', '{n}½ roku', '{n}½ roku'],
    sk: ['{n}½ roka', '{n}½ roka', '{n}½ roka'],
  },
  daysAgo: {
    en: ['{n} day ago', '{n} days ago'],
    cs: ['před {n} dnem', 'před {n} dny', 'před {n} dny'],
    sk: ['pred {n} dňom', 'pred {n} dňami', 'pred {n} dňami'],
  },
  people: {
    en: ['{n} person', '{n} people'],
    cs: ['{n} člověk', '{n} lidé', '{n} lidí'],
    sk: ['{n} človek', '{n} ľudia', '{n} ľudí'],
  },
  feeds: {
    en: ['{n} feed', '{n} feeds'],
    cs: ['{n} krmení', '{n} krmení', '{n} krmení'],
    sk: ['{n} kŕmenie', '{n} kŕmenia', '{n} kŕmení'],
  },
  timesADay: {
    en: ['{n} time a day', '{n} times a day'],
    cs: ['{n}krát denně', '{n}krát denně', '{n}krát denně'],
    sk: ['{n}-krát denne', '{n}-krát denne', '{n}-krát denne'],
  },
  feedsYesterday: {
    en: ['{n} feed logged yesterday', '{n} feeds logged yesterday'],
    cs: ['Včera zapsáno {n} krmení', 'Včera zapsána {n} krmení', 'Včera zapsáno {n} krmení'],
    sk: ['Včera zapísané {n} kŕmenie', 'Včera zapísané {n} kŕmenia', 'Včera zapísaných {n} kŕmení'],
  },
  wetYesterday: {
    en: ['{n} wet diaper logged yesterday', '{n} wet diapers logged yesterday'],
    cs: ['Včera zapsána {n} mokrá plenka', 'Včera zapsány {n} mokré plenky', 'Včera zapsáno {n} mokrých plenek'],
    sk: ['Včera zapísaná {n} mokrá plienka', 'Včera zapísané {n} mokré plienky', 'Včera zapísaných {n} mokrých plienok'],
  },
  trackedDays: {
    en: ['Average of {n} tracked day, without today.', 'Averages of {n} tracked days, without today.'],
    cs: ['Průměr z {n} sledovaného dne, bez dneška.', 'Průměry ze {n} sledovaných dnů, bez dneška.', 'Průměry z {n} sledovaných dnů, bez dneška.'],
    sk: ['Priemer z {n} sledovaného dňa, bez dneška.', 'Priemery z {n} sledovaných dní, bez dneška.', 'Priemery z {n} sledovaných dní, bez dneška.'],
  },
  changesWaiting: {
    en: [
      '{n} change is waiting on this phone and will be sent when the connection is back.',
      '{n} changes are waiting on this phone and will be sent when the connection is back.',
    ],
    cs: [
      'V telefonu čeká {n} změna. Odešle se, až bude připojení.',
      'V telefonu čekají {n} změny. Odešlou se, až bude připojení.',
      'V telefonu čeká {n} změn. Odešlou se, až bude připojení.',
    ],
    sk: [
      'V telefóne čaká {n} zmena. Odošle sa, keď bude pripojenie.',
      'V telefóne čakajú {n} zmeny. Odošlú sa, keď bude pripojenie.',
      'V telefóne čaká {n} zmien. Odošlú sa, keď bude pripojenie.',
    ],
  },
  changesRefused: {
    en: ['{n} change could not be shared', '{n} changes could not be shared'],
    cs: ['{n} změnu se nepodařilo sdílet', '{n} změny se nepodařilo sdílet', '{n} změn se nepodařilo sdílet'],
    sk: ['{n} zmenu sa nepodarilo zdieľať', '{n} zmeny sa nepodarilo zdieľať', '{n} zmien sa nepodarilo zdieľať'],
  },
  changesUnsent: {
    en: ['{n} change has not been uploaded yet and may be lost.', '{n} changes have not been uploaded yet and may be lost.'],
    cs: [
      '{n} změna ještě nebyla odeslána a může se ztratit.',
      '{n} změny ještě nebyly odeslány a mohou se ztratit.',
      '{n} změn ještě nebylo odesláno a mohou se ztratit.',
    ],
    sk: [
      '{n} zmena ešte nebola odoslaná a môže sa stratiť.',
      '{n} zmeny ešte neboli odoslané a môžu sa stratiť.',
      '{n} zmien ešte nebolo odoslaných a môžu sa stratiť.',
    ],
  },
  documents: {
    en: ['{n} document', '{n} documents'],
    cs: ['{n} dokument', '{n} dokumenty', '{n} dokumentů'],
    sk: ['{n} dokument', '{n} dokumenty', '{n} dokumentov'],
  },
} as const satisfies Record<string, Record<Language, readonly string[]>>;

export type PluralKey = keyof typeof PLURALS;
