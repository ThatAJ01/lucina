import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import { useTheme, type Theme } from './theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 24, color = 'text' }: { name: IconName; size?: number; color?: keyof Theme }) {
  return <MaterialCommunityIcons name={name} size={size} color={useTheme()[color]} />;
}
