import { Pressable, StyleSheet, View } from 'react-native';

import { animalAvatar, ANIMALS, parseAvatar, type Animal } from '@/domain/avatar';
import { type MessageKey, t } from '@/i18n';
import { Avatar } from '@/ui/Avatar';
import { LinkButton } from '@/ui/Button';
import { FormError } from '@/ui/Notice';
import { pickAvatarPhoto } from '@/ui/pick-photo';
import { Text } from '@/ui/Text';
import { space, useTheme } from '@/ui/theme';
import { useAction } from '@/ui/use-action';

const NAMES: Record<Animal, MessageKey> = {
  chick: 'Chick', bear: 'Bear', bunny: 'Bunny', fox: 'Fox', cat: 'Cat', frog: 'Frog',
};

/** Chooses who sits in the nest: one of the animals or the family's own photo. */
export function AvatarPicker({ value, onChange }: { value: string; onChange: (avatar: string) => void }) {
  const look = parseAvatar(value);
  const { error, run } = useAction();
  const pick = () =>
    run(async () => {
      const photo = await pickAvatarPhoto();
      if (photo) onChange(photo);
    });

  return (
    <View style={styles.field}>
      <View style={styles.header}>
        <Text variant="label" style={styles.title}>{t('Who sits in the nest')}</Text>
        <LinkButton title={t('Use a photo')} onPress={pick} />
      </View>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('Who sits in the nest')}>
        {'photo' in look && <Option avatar={value} label={t('Photo')} selected onPress={pick} />}
        {ANIMALS.map((animal) => (
          <Option
            key={animal}
            avatar={animalAvatar(animal)}
            label={t(NAMES[animal])}
            selected={'animal' in look && look.animal === animal}
            onPress={() => onChange(animalAvatar(animal))}
          />
        ))}
      </View>
      <FormError message={error} />
    </View>
  );
}

interface OptionProps {
  avatar: string;
  label: string;
  selected: boolean;
  onPress: () => void;
}

function Option({ avatar, label, selected, onPress }: OptionProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.option, { borderColor: selected ? theme.primary : 'transparent' }]}>
      <Avatar avatar={avatar} size={64} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.s },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  option: { borderWidth: 3, borderRadius: 40, padding: 3 },
});
