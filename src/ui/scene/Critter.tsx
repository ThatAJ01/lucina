import type { ReactNode } from 'react';
import { Circle, Ellipse, G, Path } from 'react-native-svg';

import type { Animal } from '@/domain/avatar';

const INK = '#20264A';

interface Look {
  body: string;
  face: string;
  cheeks: string;
  /** Behind the head: ears or feathers. */
  behind: ReactNode;
  /** Nose, beak or mouth. */
  mouth: ReactNode;
}

const muzzle = (color: string) => (
  <>
    <Ellipse cx={60} cy={49} rx={4.6} ry={3.4} fill={color} />
    <Path d="M54.500 55 Q57.500 58.500 60 55 Q62.500 58.500 65.500 55" stroke={INK} strokeWidth={2.2} strokeLinecap="round" fill="none" />
  </>
);

const LOOKS: Record<Animal, Look> = {
  chick: {
    body: '#4E5C94',
    face: '#FFE8CF',
    cheeks: '#FFB9A3',
    behind: (
      <Path d="M58 17 C54 10 56 5 61 2 M61 17 C62 11 66 8 71 8" stroke="#4E5C94" strokeWidth={4} strokeLinecap="round" fill="none" />
    ),
    mouth: <Path d="M55 47 Q60 44.5 65 47 Q62.5 53.5 60 53.5 Q57.5 53.5 55 47 Z" fill="#F59A2E" />,
  },
  bear: {
    body: '#9A6A48',
    face: '#F4DCC0',
    cheeks: '#F2A98C',
    behind: (
      <>
        <Circle cx={36} cy={22} r={11} fill="#9A6A48" />
        <Circle cx={84} cy={22} r={11} fill="#9A6A48" />
        <Circle cx={36} cy={22} r={5.5} fill="#E3B48F" />
        <Circle cx={84} cy={22} r={5.5} fill="#E3B48F" />
      </>
    ),
    mouth: muzzle(INK),
  },
  bunny: {
    body: '#CDBFDD',
    face: '#FFF6F0',
    cheeks: '#FFBCC4',
    behind: (
      <>
        <G transform="rotate(-14 45 20)">
          <Ellipse cx={45} cy={18} rx={8.500} ry={18} fill="#CDBFDD" />
          <Ellipse cx={45} cy={18} rx={4} ry={12} fill="#FFD3D8" />
        </G>
        <G transform="rotate(14 75 20)">
          <Ellipse cx={75} cy={18} rx={8.500} ry={18} fill="#CDBFDD" />
          <Ellipse cx={75} cy={18} rx={4} ry={12} fill="#FFD3D8" />
        </G>
      </>
    ),
    mouth: muzzle('#E77F93'),
  },
  fox: {
    body: '#E27B3C',
    face: '#FFF1E2',
    cheeks: '#FFBE9C',
    behind: (
      <>
        <Path d="M31 36 L29 6 L55 20 Z M89 36 L91 6 L65 20 Z" fill="#E27B3C" stroke="#E27B3C" strokeWidth={3} strokeLinejoin="round" />
        <Path d="M36 28 L34.500 14 L46 20.500 Z M84 28 L85.500 14 L74 20.500 Z" fill="#7B3A1C" />
      </>
    ),
    mouth: muzzle(INK),
  },
  cat: {
    body: '#7C8499',
    face: '#F3F1F4',
    cheeks: '#FFBCB4',
    behind: (
      <>
        <Path d="M32 36 L31 8 L54 20 Z M88 36 L89 8 L66 20 Z" fill="#7C8499" stroke="#7C8499" strokeWidth={3} strokeLinejoin="round" />
        <Path d="M37 28 L36.500 16 L47 21.500 Z M83 28 L83.500 16 L73 21.500 Z" fill="#FFC9C2" />
      </>
    ),
    mouth: (
      <>
        {muzzle('#E77F93')}
        <Path d="M30 50 L19 47 M30 55 L20 57 M90 50 L101 47 M90 55 L100 57" stroke="#A9AFC0" strokeWidth={2} strokeLinecap="round" />
      </>
    ),
  },
  frog: {
    body: '#63A862',
    face: '#E6F3C9',
    cheeks: '#F6B79C',
    behind: (
      <>
        <Circle cx={43} cy={20} r={11} fill="#63A862" />
        <Circle cx={77} cy={20} r={11} fill="#63A862" />
      </>
    ),
    mouth: <Path d="M50 51 Q60 59.500 70 51" stroke={INK} strokeWidth={2.8} strokeLinecap="round" fill="none" />,
  },
};

/** The animal of a child, on the 120 x 103 grid that Nest and Avatar share. Goes inside an Svg. */
export function Critter({ animal, asleep }: { animal: Animal; asleep: boolean }) {
  const { body, face, cheeks, behind, mouth } = LOOKS[animal];
  return (
    <>
      {behind}
      <Ellipse cx={60} cy={47} rx={31} ry={32} fill={body} />
      <Path d="M60 30 C64 23 84 24 84 42 C84 60 72 72 60 72 C48 72 36 60 36 42 C36 24 56 23 60 30 Z" fill={face} />
      <Circle cx={42.5} cy={51} r={5} fill={cheeks} />
      <Circle cx={77.5} cy={51} r={5} fill={cheeks} />
      {asleep ? (
        <Path
          d="M43.5 42 Q48 46.5 52.5 42 M67.5 42 Q72 46.5 76.5 42"
          stroke={INK}
          strokeWidth={2.8}
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <>
          <Circle cx={48} cy={42} r={4.2} fill={INK} />
          <Circle cx={72} cy={42} r={4.2} fill={INK} />
          <Circle cx={49.4} cy={40.5} r={1.4} fill="#FFFFFF" />
          <Circle cx={73.4} cy={40.5} r={1.4} fill="#FFFFFF" />
        </>
      )}
      {mouth}
    </>
  );
}
