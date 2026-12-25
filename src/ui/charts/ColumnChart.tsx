import { useState } from 'react';
import Svg, { G, Line, Path } from 'react-native-svg';

import { useTheme, useTones, type Tone } from '../theme';
import { ChartFrame } from './ChartFrame';
import { AxisText, TouchStrips } from './parts';
import { columnPath, linear, niceTicks } from './scale';

export interface Column {
  /** Short text for the axis, such as "24". */
  tick: string;
  /** Full text for the readout and the table, such as "Thu, 24 Dec". */
  label: string;
  value: number;
}

interface Props {
  title: string;
  summary: string;
  columns: readonly Column[];
  format: (value: number) => string;
  tone: Tone;
}

const HEIGHT = 170;
const TOP = 10;
const BOTTOM = HEIGHT - 22;
const LEFT = 34;

/** One value per day. Touch a day to read it. */
export function ColumnChart({ title, summary, columns, format, tone }: Props) {
  const theme = useTheme();
  const { ink } = useTones()[tone];
  const [selected, setSelected] = useState<number | null>(null);
  const chosen = selected === null ? undefined : columns[selected];
  const read = (column: Column) => `${column.label}: ${format(column.value)}`;

  return (
    <ChartFrame
      title={title}
      readout={chosen ? read(chosen) : summary}
      table={columns.map((c) => ({ label: c.label, value: format(c.value) })).reverse()}>
      {(width) => {
        const ticks = niceTicks(0, Math.max(...columns.map((c) => c.value), 1));
        const y = linear([0, ticks[ticks.length - 1]], [BOTTOM, TOP]);
        const band = (width - LEFT) / columns.length;
        const thickness = Math.min(30, Math.max(3, band - 5));
        // Leave out axis labels that would run into each other.
        const every = Math.ceil(24 / band);
        return (
          <>
            <Svg width={width} height={HEIGHT}>
              {ticks.map((tick) => (
                <G key={tick}>
                  <Line x1={LEFT} x2={width} y1={y(tick)} y2={y(tick)} stroke={theme.line} strokeWidth={1} />
                  <AxisText x={LEFT - 6} y={y(tick) + 4} textAnchor="end">{tick}</AxisText>
                </G>
              ))}
              {columns.map((column, i) => {
                const x = LEFT + band * i;
                return (
                  <G key={column.label}>
                    {column.value > 0 && (
                      <Path
                        d={columnPath(x + (band - thickness) / 2, y(column.value), thickness, BOTTOM)}
                        fill={ink}
                        opacity={!chosen || selected === i ? 1 : 0.45}
                      />
                    )}
                    {(columns.length - 1 - i) % every === 0 && (
                      <AxisText x={x + band / 2} y={HEIGHT - 6} textAnchor="middle">{column.tick}</AxisText>
                    )}
                  </G>
                );
              })}
            </Svg>
            <TouchStrips
              selected={selected}
              onSelect={setSelected}
              strips={columns.map((c, i) => ({ left: LEFT + band * i, width: band, label: read(c) }))}
            />
          </>
        );
      }}
    </ChartFrame>
  );
}
