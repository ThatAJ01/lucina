import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord } from '@/data/store';
import type { BreastSide, Entry, EntryDataMap } from '@/domain/types';
import { t } from '@/i18n';
import { showUndo } from '@/ui/Toast';

/** Entries that need no form. Each one is saved at once and can be undone. */
function add<T extends 'feeding' | 'sleep' | 'diaper'>(
  childId: string,
  type: T,
  data: EntryDataMap[T] & { running?: boolean },
  message: string,
) {
  const entry = {
    ...newEnvelope(childId), type, startAt: new Date().toISOString(), endAt: null, data, note: '',
  } as unknown as Entry;
  saveRecord('entries', entry);
  showUndo(message, () => deleteRecord('entries', entry.id));
}

export const startSleep = (childId: string) => add(childId, 'sleep', { running: true }, t('Sleep started'));

export const startBreastfeeding = (childId: string, side: Exclude<BreastSide, 'both'>) =>
  add(childId, 'feeding', { method: 'breast', side, running: true }, t(side === 'left' ? 'Feeding started, left side' : 'Feeding started, right side'));

export function logDiaper(childId: string, wet: boolean, dirty: boolean) {
  const what = wet && dirty ? 'Wet and dirty diaper logged' : wet ? 'Wet diaper logged' : 'Dirty diaper logged';
  add(childId, 'diaper', { wet, dirty }, t(what));
}

export function stopTimer(entry: Entry) {
  const { running: _running, ...data } = entry.data;
  saveRecord('entries', { ...entry, endAt: new Date().toISOString(), data } as Entry);
  showUndo(t('Stopped and saved'), () => saveRecord('entries', entry));
}
