import type { Child, CollectionName, Collections, Member } from '@/domain/types';

import type { ChildCollection } from '../records';

export interface PulledPage<T> {
  records: T[];
  /** Server time of the last row, or null when there was nothing new. */
  cursor: string | null;
  hasMore: boolean;
}

/** Everything the sync engine needs from a server. Implement this to use another backend. */
export interface Remote {
  listChildren(): Promise<Child[]>;
  listMembers(): Promise<Member[]>;
  push<C extends CollectionName>(collection: C, records: readonly Collections[C][]): Promise<void>;
  /** Rows that reached the server at or after `since`, oldest first, without the first `skip` of them. */
  pull<C extends ChildCollection>(
    collection: C,
    childId: string,
    since: string | null,
    skip: number,
  ): Promise<PulledPage<Collections[C]>>;
}

/** The server understood the request and said no, so repeating it unchanged will not help. */
export class RejectedError extends Error {
  override name = 'RejectedError';
}
