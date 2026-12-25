import type { Part } from './access';
import type { ApgarScore, ApgarSigns } from './apgar';

/** Fields every synced record carries. Mirrors the envelope in supabase/migrations. */
export interface RecordEnvelope {
  id: string;
  childId: string;
  /** ISO time of the last change made by a person. Newer wins. */
  updatedAt: string;
  deletedAt: string | null;
  createdBy: string | null;
}

export type Sex = 'female' | 'male';

export interface Child {
  id: string;
  name: string;
  /** Local calendar date, YYYY-MM-DD. */
  birthDate: string;
  sex: Sex | null;
  gestationWeeks: number | null;
  birthWeightG: number | null;
  birthLengthMm: number | null;
  birthHeadMm: number | null;
  notes: string;
  /** "animal:bear" for a drawing, a data URL for a photo, or empty for the chick. */
  avatar: string;
  bloodType: string;
  allergies: string;
  conditions: string;
  insurance: string;
  updatedAt: string;
  createdBy: string | null;
}

export type FeedingMethod = 'breast' | 'bottle' | 'solids';
export type BreastSide = 'left' | 'right' | 'both';
export type MilkKind = 'breast_milk' | 'formula' | 'mixed';
export type StoolColor = 'black' | 'green' | 'yellow' | 'brown' | 'red' | 'pale';

/** Type specific fields of an entry. All measurements are stored in metric units. */
export interface EntryDataMap {
  feeding: {
    method: FeedingMethod;
    side?: BreastSide;
    milk?: MilkKind;
    amountMl?: number;
    food?: string;
  };
  sleep: object;
  diaper: { wet: boolean; dirty: boolean; stoolColor?: StoolColor };
  growth: { weightG?: number; lengthMm?: number; headMm?: number };
  temperature: { celsius: number };
  medication: { name: string; dose?: string };
  vaccination: { name: string };
  symptom: { symptoms: string[] };
  pumping: { amountMl: number };
  activity: { name: string };
  /** `key` is one of src/domain/milestones.ts, or missing for the family's own. `about`: only the month is known. */
  milestone: { name: string; key?: string; about?: boolean };
  care: { name: string };
  custom: { metricId: string; value: number | boolean | string };
  /** "scores" is the birth record, one entry per child. "check" is one look at the five signs later on. */
  apgar: { scores: ApgarScore[] } | { check: ApgarSigns };
}

export type EntryType = keyof EntryDataMap;

export type EntryOf<T extends EntryType> = RecordEnvelope & {
  type: T;
  startAt: string;
  /** Null for a moment in time, or while a timer is still running. */
  endAt: string | null;
  data: EntryDataMap[T] & {
    /** Set when this entry ticks off one occurrence of a routine. */
    routineKey?: string;
    /** True while a timer is running, which tells it apart from a moment in time. */
    running?: boolean;
    /** Set when the app logged this by itself: the real time is within this many minutes. */
    autoWithin?: number;
  };
  note: string;
};

/** Distributes over the union so that checking `type` narrows `data`. */
export type Entry = { [T in EntryType]: EntryOf<T> }[EntryType];

export type BirthApgar = EntryOf<'apgar'> & { data: { scores: ApgarScore[] } };
export type ApgarCheck = EntryOf<'apgar'> & { data: { check: ApgarSigns } };
export const isBirthApgar = (entry: Entry): entry is BirthApgar => entry.type === 'apgar' && 'scores' in entry.data;
export const isApgarCheck = (entry: Entry): entry is ApgarCheck => entry.type === 'apgar' && 'check' in entry.data;

export type MetricKind = 'number' | 'yesno' | 'text';

/** A measurement the family added themselves. */
export interface Metric extends RecordEnvelope {
  name: string;
  unit: string;
  kind: MetricKind;
}

/** A daily instruction from the nurse or doctor, such as "feed every 3 hours". */
export interface Routine extends RecordEnvelope {
  title: string;
  instructions: string;
  /** Opens this log form when ticked off. Null means a plain check mark. */
  entryType: EntryType | null;
  /** Local times of day, HH:mm. */
  times: string[];
  startDate: string;
  endDate: string | null;
  /** Since when the app logs this by itself; null while people do. */
  autoFrom: string | null;
  /** How many minutes around the planned time an automatic check-in stands for. */
  autoWithin: number;
  /** What an automatic check-in logs, in the shape of "data" of an entry. */
  autoData: object | null;
}

export type AppointmentKind = 'checkup' | 'vaccination' | 'specialist' | 'other';

export interface Appointment extends RecordEnvelope {
  title: string;
  kind: AppointmentKind;
  startAt: string;
  endAt: string;
  location: string;
  doctor: string;
  notes: string;
  reminderMinutes: number | null;
}

export type ContactKind = 'doctor' | 'after_hours' | 'hospital' | 'midwife' | 'family' | 'other';

/** Whom to call about the child. */
export interface Contact extends RecordEnvelope {
  kind: ContactKind;
  name: string;
  phone: string;
  address: string;
  notes: string;
}

export type DocumentKind = 'report' | 'vaccination' | 'results' | 'prescription' | 'insurance' | 'other';

/** Describes an imported file. The file itself is kept by src/data/files. */
export interface ChildDocument extends RecordEnvelope {
  title: string;
  kind: DocumentKind;
  /** The day on the document, YYYY-MM-DD. */
  dated: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  notes: string;
}

export type MemberRole = 'owner' | 'editor' | 'viewer';

export interface Member {
  childId: string;
  userId: string;
  role: MemberRole;
  /** Who they are to the child: a key from src/domain/access.ts or the family's own words. */
  relation: string;
  /** The parts somebody with view only access sees. Null means everything. */
  sees: Part[] | null;
  displayName: string;
}

/** Everything that is stored on the phone and synced, keyed by collection. */
export interface Collections {
  children: Child;
  entries: Entry;
  metrics: Metric;
  routines: Routine;
  appointments: Appointment;
  contacts: Contact;
  documents: ChildDocument;
}

export type CollectionName = keyof Collections;
