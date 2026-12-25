import { useState } from 'react';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { useTheme, useTones, type Tone } from '../theme';
import { ChartFrame } from './ChartFrame';
import { AxisText, TouchStrips } from './parts';
import { linear, linePath, niceTicks } from './scale';

export interface LinePoint {
  x: number;
  y: number;
  /** Text for the readout and the table, such as "Thu, 24 Dec". */
  label: string;
}

export interface ReferenceLine {
  name: string;
  points: readonly { x: number; y: number }[];
}

interface Props {
  title: string;
  summary: string;
  points: readonly LinePoint[];
  /** Quiet comparison curves, named at their right end. */
  references?: readonly ReferenceLine[];
  xTicks: readonly { x: number; label: string }[];
  xDomain: readonly [number, number];
  /** Always shown in full, for values with a fixed scale. */
  yDomain?: readonly [number, number];
  format: (value: number) => string;
  tone: Tone;
}

const HEIGHT = 220;
const TOP = 10;
const BOTTOM = HEIGHT - 24;
const LEFT = 38;

/** Measurements over time. Touch near a point to read it. */
export function LineChart({ title, summary, points, references = [], xTicks, xDomain, yDomain, format, tone }: Props) {
  const theme = useTheme();
  const { ink } = useTones()[tone];
  const [selected, setSelected] = useState<number | null>(null);
  // The data can get shorter while a point is chosen.
  const chosen = selected === null ? undefined : points[selected];
  const read = (point: LinePoint) => `${point.label}: ${format(point.y)}`;
  const right = references.length > 0 ? 36 : 12;

  return (
    <ChartFrame
      title={title}
      readout={chosen ? read(chosen) : summary}
      table={points.map((p) => ({ label: p.label, value: format(p.y) })).reverse()}>
      {(width) => {
        const values = [...points, ...references.flatMap((r) => r.points)].map((p) => p.y).concat(yDomain ?? []);
        const ticks = niceTicks(Math.min(...values), Math.max(...values));
        const x = linear(xDomain, [LEFT + 8, width - right]);
        const y = linear([ticks[0], ticks[ticks.length - 1]], [BOTTOM, TOP]);
        const place = (list: readonly { x: number; y: number }[]) => list.map((p) => ({ x: x(p.x), y: y(p.y) }));
        const placed = place(points);
        return (
          <>
            <Svg width={width} height={HEIGHT}>
              {ticks.map((tick) => (
                <G key={tick}>
                  <Line x1={LEFT} x2={width - right} y1={y(tick)} y2={y(tick)} stroke={theme.line} strokeWidth={1} />
                  <AxisText x={LEFT - 6} y={y(tick) + 4} textAnchor="end">{tick}</AxisText>
                </G>
              ))}
              {xTicks.map((tick) => (
                <AxisText key={tick.x} x={x(tick.x)} y={HEIGHT - 6} textAnchor="middle">{tick.label}</AxisText>
              ))}
              {references.map((reference) => {
                const end = reference.points[reference.points.length - 1];
                if (!end) return null;
                return (
                  <G key={reference.name}>
                    <Path
                      d={linePath(place(reference.points))}
                      stroke={theme.muted}
                      strokeWidth={1.5}
                      strokeDasharray="6 4"
                      fill="none"
                    />
                    <AxisText x={x(end.x) + 5} y={y(end.y) + 4}>{reference.name}</AxisText>
                  </G>
                );
              })}
              <Path
                d={linePath(placed)}
                stroke={ink}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
              />
              {placed.map((p, i) => (
                <Circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={selected === i ? 7 : 5}
                  fill={ink}
                  stroke={theme.background}
                  strokeWidth={2}
                />
              ))}
            </Svg>
            <TouchStrips
              selected={selected}
              onSelect={setSelected}
              strips={placed.map((p, i) => {
                // Each point answers to the whole strip that is closest to it.
                const from = i === 0 ? LEFT : (placed[i - 1].x + p.x) / 2;
                const to = i === placed.length - 1 ? width : (p.x + placed[i + 1].x) / 2;
                return { left: from, width: Math.max(1, to - from), label: read(points[i]) };
              })}
            />
          </>
        );
      }}
    </ChartFrame>
  );
}
