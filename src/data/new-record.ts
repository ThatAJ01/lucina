import { randomUUID } from 'expo-crypto';

import type { RecordEnvelope } from '@/domain/types';

/** Ids are made on the phone, so records can be created without a connection. */
export const newId = () => randomUUID();

/** Envelope for a new record. saveRecord() sets the final updatedAt. */
export function newEnvelope(childId: string): RecordEnvelope {
  return { id: newId(), childId, updatedAt: new Date().toISOString(), deletedAt: null, createdBy: null };
}
