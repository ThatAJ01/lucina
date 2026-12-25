import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** How far a hill reaches up over whatever comes before it. */
export const HILL_RISE = 30;

const CRESTS = [
  'M0,22 C70,2 150,0 220,12 C290,24 340,26 400,10 V31 H0 Z',
  'M0,8 C80,26 170,30 250,14 C310,2 360,2 400,14 V31 H0 Z',
  'M0,18 C60,28 130,10 200,8 C280,6 330,24 400,20 V31 H0 Z',
  'M0,12 C90,0 160,24 240,22 C310,20 350,4 400,8 V31 H0 Z',
];

interface Props {
  color: string;
  /** Neighbouring hills should use different crests. */
  crest: number;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** A full-width field of colour with a rolling upper edge. */
export function Hill({ color, crest, children, style }: Props) {
  return (
    <View style={styles.hill}>
      <Svg width="100%" height={HILL_RISE} viewBox="0 0 400 30" preserveAspectRatio="none">
        <Path d={CRESTS[crest % CRESTS.length]} fill={color} />
      </Svg>
      <View style={[styles.ground, { backgroundColor: color }, style]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  hill: { marginTop: -HILL_RISE },
  // One pixel of overlap hides the seam between the drawing and the view.
  ground: { marginTop: -1 },
});
