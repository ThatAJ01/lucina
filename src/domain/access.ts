import type { CollectionName, Collections, EntryType, Member, MemberRole } from './types';

/**
 * Who somebody is to the child, and what they get to see. The server enforces
 * this too: supabase/migrations/20261225000100_family_roles.sql has the same parts.
 */
export const RELATIONS = ['mom', 'dad', 'grandma', 'grandpa', 'doctor'] as const;
export type KnownRelation = (typeof RELATIONS)[number];

export const isKnownRelation = (relation: string): relation is KnownRelation =>
  (RELATIONS as readonly string[]).includes(relation);

/** Parts of the log that can be shared one by one. */
export const PARTS = [
  'feeding', 'sleep', 'diaper', 'growth', 'health', 'moments', 'stats', 'plan', 'appointments', 'documents',
] as const;
export type Part = (typeof PARTS)[number];

const PART_OF_ENTRY: Record<EntryType, Part> = {
  feeding: 'feeding',
  pumping: 'feeding',
  sleep: 'sleep',
  diaper: 'diaper',
  growth: 'growth',
  temperature: 'health',
  medication: 'health',
  symptom: 'health',
  vaccination: 'health',
  apgar: 'health',
  activity: 'moments',
  milestone: 'moments',
  custom: 'stats',
  care: 'plan',
};

export interface Access {
  role: MemberRole;
  /** Null means everything. */
  sees: Part[] | null;
}

export type Sees = (part: Part) => boolean;
export const seesAll: Sees = () => true;
export const seesOf = (access: Pick<Access, 'sees'> | undefined): Sees => {
  const parts = access?.sees;
  return parts ? (part) => parts.includes(part) : seesAll;
};

/** What fits most people of that kind. The owner can change it before sending the code. */
export function usualAccess(relation: string): Access {
  if (relation === 'mom' || relation === 'dad') return { role: 'editor', sees: null };
  if (relation === 'doctor') return { role: 'viewer', sees: null };
  return { role: 'viewer', sees: ['feeding', 'sleep', 'growth', 'moments'] };
}

/** All parts ticked is the same as no limit, so that parts added later are included. */
export function toAccess(role: MemberRole, parts: readonly string[]): Access {
  const sees = PARTS.filter((part) => parts.includes(part));
  return { role, sees: role === 'viewer' && sees.length < PARTS.length ? sees : null };
}

const accessKey = ({ sees }: Pick<Member, 'sees'>) => (sees ? [...sees].sort().join() : 'all');
export const seesTheSame = (a: Member, b: Member) => accessKey(a) === accessKey(b);

/** The same rule as the read policies on the server. */
export function isShown<C extends CollectionName>(sees: Sees, collection: C, record: Collections[C]): boolean {
  switch (collection) {
    case 'entries': {
      const { type } = record as Collections['entries'];
      return Object.hasOwn(PART_OF_ENTRY, type) ? sees(PART_OF_ENTRY[type]) : PARTS.every(sees);
    }
    case 'metrics':
      return sees('stats');
    case 'routines':
      return sees('plan') && sees(PART_OF_ENTRY[(record as Collections['routines']).entryType ?? 'care'] ?? 'plan');
    case 'appointments':
      return sees('appointments');
    case 'documents':
      return sees('documents');
    default:
      // The profile and the emergency contacts are there for everybody.
      return true;
  }
}
