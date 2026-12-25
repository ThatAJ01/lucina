import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { parseAvatar } from '@/domain/avatar';

import { Critter } from './Critter';

interface Props {
  /** Of the child; the chick when there is none. */
  avatar?: string;
  asleep: boolean;
  size?: number;
}

/** The child's animal or photo in its nest: asleep while the baby sleeps, awake otherwise. It breathes slowly. */
export function Nest({ avatar = '', asleep, size = 120 }: Props) {
  const look = parseAvatar(avatar);
  const breath = useSharedValue(0);
  const still = useReducedMotion();

  useEffect(() => {
    if (still) return;
    breath.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [breath, still]);

  const breathing = useAnimatedStyle(() => ({ transform: [{ translateY: breath.get() * -3 }] }));
  const height = size * 0.86;

  return (
    <View style={{ width: size, height }}>
      <Animated.View style={[styles.layer, breathing]}>
        {'photo' in look ? (
          <Image source={{ uri: look.photo }} style={[styles.photo, photoPlace(size)]} accessible={false} />
        ) : (
          <Svg width={size} height={height} viewBox="0 0 120 103">
            <Critter animal={look.animal} asleep={asleep} />
          </Svg>
        )}
      </Animated.View>
      <Svg width={size} height={height} viewBox="0 0 120 103" style={styles.layer}>
        <Path d="M10 60 C28 69 92 69 110 60 C109 86 88 101 60 101 C32 101 11 86 10 60 Z" fill="#8C5F42" />
        <Path d="M94 66 C101 64.500 106 62.500 110 60 C109 86 88 101 60 101 C84 95 93 82 94 66 Z" fill="#6F4832" />
        <Path
          d="M3 62 C24 74 70 76 117 58 M7 56 C36 72 88 70 112 66 M16 77 C40 86 74 86 103 74 M24 88 C46 95 72 94 95 84"
          stroke="#B88A62"
          strokeWidth={3.2}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M14 70 C40 80 84 78 108 68 M20 83 C44 90 70 90 98 80"
          stroke="#D9B086"
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}

/** Where the animals have their head. */
function photoPlace(size: number) {
  const side = size * 0.6;
  return { width: side, height: side, borderRadius: side / 2, left: (size - side) / 2, top: size * 0.04 };
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  photo: { position: 'absolute', borderWidth: 3, borderColor: '#FFFFFF' },
});
