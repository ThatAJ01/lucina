import type { ContactKind } from '@/domain/types';
import type { MessageKey } from '@/i18n';
import type { GlyphName } from '@/ui/Glyph';
import type { Tone } from '@/ui/theme';

/** In the order in which they are listed. */
export const CONTACT_KINDS: Record<ContactKind, { label: MessageKey; glyph: GlyphName; tone: Tone }> = {
  doctor: { label: 'Pediatrician', glyph: 'heart', tone: 'body' },
  after_hours: { label: 'After-hours clinic', glyph: 'moon', tone: 'sleep' },
  hospital: { label: 'Hospital', glyph: 'cross', tone: 'body' },
  midwife: { label: 'Midwife or nurse', glyph: 'bird', tone: 'feed' },
  family: { label: 'Family', glyph: 'people', tone: 'own' },
  other: { label: 'Other', glyph: 'phone', tone: 'diaper' },
};
