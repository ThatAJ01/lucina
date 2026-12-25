import { isKnownRelation, type KnownRelation, type Part, PARTS } from '@/domain/access';
import type { Member, MemberRole } from '@/domain/types';
import { type MessageKey, t } from '@/i18n';
import type { GlyphName } from '@/ui/Glyph';
import type { Tone } from '@/ui/theme';

export const RELATION_LABEL: Record<KnownRelation, MessageKey> = {
  mom: 'Mom',
  dad: 'Dad',
  grandma: 'Grandma',
  grandpa: 'Grandpa',
  doctor: 'Doctor',
};

export const ROLE_LABEL: Record<MemberRole, MessageKey> = {
  owner: 'Owner',
  editor: 'Can add and change',
  viewer: 'View only',
};

export const PART_LABEL: Record<Part, MessageKey> = {
  feeding: 'Feeding',
  sleep: 'Sleep',
  diaper: 'Diapers',
  growth: 'Growth',
  health: 'Health, medicine and Apgar score',
  moments: 'Activities and milestones',
  stats: 'Your own stats',
  plan: 'Care plan',
  appointments: 'Appointments',
  documents: 'Documents',
};

/** The family's own words are shown the way they were written. */
export const relationText = (relation: string) => (isKnownRelation(relation) ? t(RELATION_LABEL[relation]) : relation);

export function accessText({ role, sees }: Pick<Member, 'role' | 'sees'>): string {
  const parts = sees && PARTS.filter((part) => sees.includes(part)).map((part) => t(PART_LABEL[part]));
  return parts ? `${t(ROLE_LABEL[role])}: ${parts.join(', ')}` : t(ROLE_LABEL[role]);
}

/** "Jana (Grandma)", or only the name while nobody said who that is. */
export const personText = ({ displayName, relation }: Pick<Member, 'displayName' | 'relation'>) =>
  relation ? `${displayName} (${relationText(relation)})` : displayName;

export function relationBadge(relation: string): { name: GlyphName; tone: Tone } {
  if (relation === 'doctor') return { name: 'cross', tone: 'body' };
  if (relation === 'grandma' || relation === 'grandpa') return { name: 'heart', tone: 'feed' };
  return { name: 'bird', tone: 'own' };
}
