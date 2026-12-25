import { Image, StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';

import { parseAvatar, type Animal } from '@/domain/avatar';

import { Critter } from './scene/Critter';
import { useTones, type Tone } from './theme';

const DISC: Record<Animal, Tone> = {
  chick: 'sleep', bear: 'feed', bunny: 'own', fox: 'diaper', cat: 'body', frog: 'feed',
};

/** A child's animal or photo on a disc. The name is always next to it, so screen readers skip it. */
export function Avatar({ avatar, size = 48 }: { avatar: string; size?: number }) {
  const tones = useTones();
  const look = parseAvatar(avatar);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if ('photo' in look) return <Image source={{ uri: look.photo }} style={round} accessible={false} />;
  return (
    <View style={[styles.disc, round, { backgroundColor: tones[DISC[look.animal]].fill }]}>
      <Svg width={size} height={size} viewBox="14 -4 92 92">
        <Critter animal={look.animal} asleep={false} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ disc: { overflow: 'hidden' } });
