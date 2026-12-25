import { localNumber, t } from '@/i18n';

/** Records are always stored in metric units. This file is the only place that converts. */
export type UnitSystem = 'metric' | 'imperial';
export type Quantity = 'weight' | 'length' | 'volume' | 'temperature';

interface Unit {
  label: string;
  digits: number;
  /** Stored value (g, mm, ml, °C) to the number shown. */
  show: (stored: number) => number;
  store: (shown: number) => number;
  /** Accepted range of the stored value; catches slips such as 45 kg for 4.5 kg. */
  range: readonly [number, number];
}

const scaled = (label: string, digits: number, factor: number, range: readonly [number, number], round = 1): Unit => ({
  label,
  digits,
  show: (v) => v / factor,
  store: (v) => Math.round((v * factor) / round) * round,
  range,
});

const RANGES = {
  weight: [200, 30_000],
  length: [150, 1300],
  volume: [1, 1000],
  temperature: [30, 43],
} as const;

const UNITS: Record<UnitSystem, Record<Quantity, Unit>> = {
  metric: {
    weight: scaled('kg', 3, 1000, RANGES.weight),
    length: scaled('cm', 1, 10, RANGES.length),
    volume: scaled('ml', 0, 1, RANGES.volume),
    temperature: {
      label: '°C',
      digits: 1,
      show: (v) => v,
      store: (v) => Math.round(v * 100) / 100,
      range: RANGES.temperature,
    },
  },
  imperial: {
    weight: scaled('lb', 2, 453.59237, RANGES.weight),
    length: scaled('in', 1, 25.4, RANGES.length),
    volume: scaled('fl oz', 1, 29.5735, RANGES.volume),
    temperature: {
      label: '°F',
      digits: 1,
      show: (v) => (v * 9) / 5 + 32,
      store: (v) => Math.round((((v - 32) * 5) / 9) * 100) / 100,
      range: RANGES.temperature,
    },
  },
};

export const unitLabel = (q: Quantity, system: UnitSystem) => UNITS[system][q].label;

/** The bare number for an input field. */
export function toInput(q: Quantity, stored: number | null | undefined, system: UnitSystem): string {
  if (stored == null) return '';
  const unit = UNITS[system][q];
  return localNumber(String(Number(unit.show(stored).toFixed(unit.digits))));
}

export function toDisplayNumber(q: Quantity, stored: number, system: UnitSystem): number {
  const unit = UNITS[system][q];
  return Number(unit.show(stored).toFixed(unit.digits));
}

export function formatQuantity(q: Quantity, stored: number, system: UnitSystem): string {
  const unit = UNITS[system][q];
  const digits = q === 'weight' && system === 'metric' ? 2 : unit.digits;
  return `${localNumber(unit.show(stored).toFixed(digits))} ${unit.label}`;
}

/** Accepts a decimal comma. Returns null when the text is not a plain number. */
export function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(',', '.');
  // Longer than any measurement: a stuck key, and past what a number can hold exactly.
  if (cleaned.length > 15 || !/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  return Number(cleaned);
}

export type ParsedQuantity =
  | { ok: true; value: number | undefined }
  | { ok: false; error: string };

/** Empty text is fine and gives undefined; anything else must be a sensible measurement. */
export function parseQuantity(q: Quantity, text: string, system: UnitSystem): ParsedQuantity {
  if (!text.trim()) return { ok: true, value: undefined };
  const unit = UNITS[system][q];
  const shown = parseNumber(text);
  if (shown === null) return { ok: false, error: t('Enter a number in {unit}', { unit: unit.label }) };
  const value = unit.store(shown);
  const [min, max] = unit.range;
  if (value < min || value > max) {
    const limit = (v: number) => localNumber(String(Number(unit.show(v).toFixed(unit.digits > 1 ? 1 : unit.digits))));
    return { ok: false, error: t('Expected {min} to {max} {unit}', { min: limit(min), max: limit(max), unit: unit.label }) };
  }
  return { ok: true, value };
}
