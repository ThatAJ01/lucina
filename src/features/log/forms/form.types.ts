import type { ComponentType } from 'react';

import type { BreastSide, Entry, EntryDataMap, EntryType, FeedingMethod, Metric } from '@/domain/types';
import type { UnitSystem } from '@/domain/units';

/**
 * How long an entry can take: "moment" has one time, "lasting" an end if you
 * want to note it, and "timer" a start and an end and can run while you watch.
 */
export type Span = 'moment' | 'lasting' | 'timer';

export interface FormContext {
  units: UnitSystem;
  /** Only for the "custom" form: the measurement being logged. */
  metric: Metric | null;
  /** The latest entry of the same type, to prefill what usually stays the same. */
  previous: Entry | null;
  /** Only for feeding: how, when a button already said so. */
  method?: FeedingMethod;
  /** Only for feeding: the breast whose turn it is. */
  side?: BreastSide;
}

export interface FieldsProps<D> {
  draft: D;
  set: (patch: Partial<D>) => void;
  context: FormContext;
}

/**
 * One kind of log entry. `D` is what the inputs hold while typing (mostly
 * text); `submit` turns that into checked data or an error message.
 */
export interface EntryForm<T extends EntryType, D> {
  span: (draft: D) => Span;
  init: (data: EntryDataMap[T] | null, context: FormContext) => D;
  Fields: ComponentType<FieldsProps<D>>;
  submit: (draft: D, context: FormContext) => { data: EntryDataMap[T] } | { error: string };
}
