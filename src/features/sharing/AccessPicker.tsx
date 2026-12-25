import { type Access, type Part, PARTS } from '@/domain/access';
import { t } from '@/i18n';
import { ChoiceChips, MultiChips } from '@/ui/Chips';
import { Text } from '@/ui/Text';

import { PART_LABEL, ROLE_LABEL } from './labels';

interface Props {
  value: Access;
  onChange: (access: Access) => void;
}

/** What somebody may do, and for people who only look, what they see. */
export function AccessPicker({ value: { role, sees }, onChange }: Props) {
  return (
    <>
      <ChoiceChips
        label={t('What can they do?')}
        value={role}
        onChange={(next) => onChange({ role: next, sees: next === 'viewer' ? sees : null })}
        choices={[
          { value: 'editor', label: t(ROLE_LABEL.editor) },
          { value: 'viewer', label: t(ROLE_LABEL.viewer) },
        ]}
      />
      {role === 'viewer' && (
        <>
          <MultiChips
            label={t('What can they see?')}
            value={sees ?? PARTS}
            onChange={(parts) => onChange({ role, sees: parts as Part[] })}
            choices={PARTS.map((value) => ({ value, label: t(PART_LABEL[value]) }))}
          />
          <Text variant="small" color="muted">
            {t('The profile with allergies and notes, and the emergency contacts, are always visible. In an emergency everybody needs them.')}
          </Text>
        </>
      )}
    </>
  );
}
