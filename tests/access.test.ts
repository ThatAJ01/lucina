import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { planEvents } from '@/calendar/plan';
import { toRow } from '@/data/sync/mapper';
import { isShown, PARTS, seesAll, seesOf, toAccess, usualAccess, type Part } from '@/domain/access';
import { checkupFigures, checkupReport } from '@/domain/report';
import type { Entry, EntryType, Routine } from '@/domain/types';

import { makeAppointment, makeChild, makeEntry } from './helpers/records';
import { startServer, type TestServer } from './helpers/server';

const DATA: Record<EntryType, object> = {
  feeding: { method: 'bottle', amountMl: 60 },
  pumping: { amountMl: 60 },
  sleep: {},
  diaper: { wet: true, dirty: false },
  growth: { weightG: 3600 },
  temperature: { celsius: 37 },
  medication: { name: 'Vitamin D' },
  symptom: { symptoms: ['Cough'] },
  vaccination: { name: 'Hexa' },
  activity: { name: 'Bath' },
  milestone: { name: 'Smile' },
  care: { name: 'Navel' },
  custom: { metricId: 'm', value: 1 },
  apgar: { scores: [{ minute: 5, total: 9 }] },
};
const TYPES = Object.keys(DATA) as EntryType[];

let server: TestServer;
let anna: string;
let grandma: string;
let ben: string;
let child: ReturnType<typeof makeChild>;

const envelope = () => {
  const { id, childId, updatedAt, deletedAt, createdBy } = makeAppointment(child.id);
  return { id, childId, updatedAt, deletedAt, createdBy };
};
const entryOf = (type: EntryType) => makeEntry(type, '2026-03-05T08:00', DATA[type] as never, null, child.id) as Entry;
const routineOf = (entryType: EntryType | null): Routine => ({
  ...envelope(), title: `Plan ${entryType}`, instructions: '', entryType, times: ['08:00'], startDate: '2026-03-01',
  endDate: null, autoFrom: null, autoWithin: 5, autoData: null,
});

async function join(userId: string, role: string, relation = '', sees: Part[] | null = null) {
  const [row] = await server.as(anna, 'select public.create_invite($1, $2, $3, $4) as code', [child.id, role, relation, sees]);
  await server.as(userId, 'select public.accept_invite($1)', [row.code]);
}
const memberRow = async (userId: string) =>
  (await server.as(anna, 'select role, relation, sees from public.child_members where child_id = $1 and user_id = $2', [child.id, userId]))[0];
const setAccess = (by: string, who: string, role: string, sees: string[] | null) =>
  server.as(by, 'select public.set_access($1, $2, $3, $4)', [child.id, who, role, sees]);
const setRelation = (by: string, who: string, relation: string) =>
  server.as(by, 'select public.set_relation($1, $2, $3)', [child.id, who, relation]);

beforeAll(async () => {
  server = await startServer();
}, 60_000);
beforeEach(async () => {
  anna = await server.addUser('Anna');
  grandma = await server.addUser('Jana');
  ben = await server.addUser('Ben');
  child = makeChild();
  await server.upsert(anna, 'children', [toRow(child)]);
});

describe('what a grandparent sees', () => {
  it('is the same on the server and in the app, for every part', async () => {
    const entries = TYPES.map(entryOf);
    const routines = [null, ...TYPES].map(routineOf);
    const metric = { ...envelope(), name: 'Oxygen', unit: '%', kind: 'number' as const };
    const appointment = makeAppointment(child.id);
    const contact = { ...envelope(), kind: 'doctor' as const, name: 'Dr. Novak', phone: '1', address: '', notes: '' };
    const paper = {
      ...envelope(), title: 'Report', kind: 'report' as const, dated: '2026-03-02', fileName: 'r.pdf',
      mimeType: 'application/pdf', sizeBytes: 1, notes: '',
    };
    const all = { entries, routines, metrics: [metric], appointments: [appointment], contacts: [contact], documents: [paper] };
    for (const [table, records] of Object.entries(all)) await server.upsert(anna, table, records.map(toRow));
    const file = `${child.id}/${paper.id}`;
    await server.as(anna, "insert into storage.objects (bucket_id, name) values ('documents', $1)", [file]);
    await join(grandma, 'viewer', 'grandma', ['sleep']);

    const cases: Part[][] = [...PARTS.map((part) => [part]), ['plan', 'feeding'], [...PARTS]];
    for (const parts of cases) {
      await setAccess(anna, grandma, 'viewer', parts);
      const sees = seesOf({ sees: parts });
      for (const [table, records] of Object.entries(all)) {
        const rows = await server.as(grandma, `select id from public.${table} where child_id = $1`, [child.id]);
        const expected = (records as { id: string }[]).filter((r) => isShown(sees, table as 'entries', r as Entry));
        expect(rows.map((r) => r.id).sort(), `${table} with ${parts}`).toEqual(expected.map((r) => r.id).sort());
      }
      const files = await server.as(grandma, 'select name from storage.objects where name = $1', [file]);
      expect(files.length, `file with ${parts}`).toBe(parts.includes('documents') ? 1 : 0);
    }
  });

  it('leaves out kinds of entries it does not know', async () => {
    await server.upsert(anna, 'entries', [{ ...toRow(entryOf('sleep')), type: 'secret' }]);
    await join(grandma, 'viewer', 'grandma', PARTS.filter((part) => part !== 'health'));
    expect(await server.as(grandma, 'select id from public.entries')).toEqual([]);
    await setAccess(anna, grandma, 'viewer', null);
    expect(await server.as(grandma, 'select id from public.entries where child_id = $1', [child.id])).toHaveLength(1);
  });

  it('cannot be changed by the grandparent', async () => {
    await server.upsert(anna, 'entries', [toRow(entryOf('medication'))]);
    await join(grandma, 'viewer', 'grandma', ['sleep']);
    await expect(setAccess(grandma, grandma, 'viewer', null)).rejects.toThrow('Only the owner');
    await expect(setAccess(grandma, grandma, 'editor', null)).rejects.toThrow('Only the owner');
    await server.as(grandma, 'update public.child_members set sees = null where user_id = $1', [grandma]).catch(() => []);
    expect(await memberRow(grandma)).toEqual({ role: 'viewer', relation: 'grandma', sees: ['sleep'] });
    expect(await server.as(grandma, 'select id from public.entries')).toEqual([]);
    await expect(server.upsert(grandma, 'entries', [toRow(entryOf('sleep'))])).rejects.toThrow('row-level security');
  });
});

describe('roles in the family', () => {
  it('come with the invite and can be the family\'s own words', async () => {
    await join(grandma, 'viewer', '  Aunt Eva ', ['sleep', 'growth']);
    expect(await memberRow(grandma)).toEqual({ role: 'viewer', relation: 'Aunt Eva', sees: ['sleep', 'growth'] });
  });

  it('still accept an invite from an older version of the app', async () => {
    const [row] = await server.as(anna, 'select public.create_invite(target_child => $1, invite_role => $2) as code', [child.id, 'viewer']);
    await server.as(ben, 'select public.accept_invite($1)', [row.code]);
    expect(await memberRow(ben)).toEqual({ role: 'viewer', relation: '', sees: null });
  });

  it('are set by everybody for themselves and by the owner for all', async () => {
    await join(grandma, 'viewer');
    await join(ben, 'editor');
    await setRelation(anna, anna, 'mom');
    await setRelation(ben, ben, 'dad');
    await setRelation(anna, grandma, 'grandma');
    expect([await memberRow(anna), await memberRow(ben), await memberRow(grandma)].map((m) => m.relation)).toEqual(['mom', 'dad', 'grandma']);
    await expect(setRelation(ben, grandma, 'x')).rejects.toThrow('Only the owner');
    await expect(setRelation(await server.addUser('Stranger'), ben, 'x')).rejects.toThrow('Only the owner');
    await expect(setRelation(ben, ben, 'x'.repeat(41))).rejects.toThrow();
  });

  it('keep exactly one owner', async () => {
    await join(ben, 'editor', 'dad');
    await expect(setAccess(anna, ben, 'owner', null)).rejects.toThrow('Only the owner');
    await setAccess(anna, anna, 'viewer', ['sleep']);
    expect((await memberRow(anna)).role).toBe('owner');
    await expect(setAccess(ben, anna, 'viewer', null)).rejects.toThrow('Only the owner');
  });

  it('refuse limits that make no sense', async () => {
    await join(ben, 'viewer');
    for (const [role, sees] of [['viewer', []], ['viewer', ['nonsense']], ['editor', ['sleep']]] as const) {
      await expect(setAccess(anna, ben, role, [...sees]), `${role} ${sees}`).rejects.toThrow();
    }
    await expect(join(grandma, 'viewer', '', [])).rejects.toThrow();
  });

  it('are closed to visitors who are not signed in', async () => {
    for (const call of [
      `public.can_see('${child.id}', 'sleep')`, `public.set_relation('${child.id}', '${anna}', 'x')`,
      `public.set_access('${child.id}', '${ben}', 'viewer', null)`, `public.create_invite('${child.id}', 'viewer', '', null)`,
    ]) {
      await expect(server.as(null, `select ${call}`), call).rejects.toThrow('permission denied');
    }
  });
});

describe('choosing access', () => {
  it('starts from what is usual', () => {
    expect(usualAccess('dad')).toEqual({ role: 'editor', sees: null });
    expect(usualAccess('doctor')).toEqual({ role: 'viewer', sees: null });
    expect(usualAccess('grandpa').sees).not.toContain('health');
  });
  it('treats everything ticked as no limit, and never limits people who write', () => {
    expect(toAccess('viewer', PARTS)).toEqual({ role: 'viewer', sees: null });
    expect(toAccess('viewer', ['sleep', 'nonsense'])).toEqual({ role: 'viewer', sees: ['sleep'] });
    expect(toAccess('editor', ['sleep'])).toEqual({ role: 'editor', sees: null });
  });
});

describe('numbers for people who see only a part', () => {
  const now = new Date('2026-03-06T12:00');
  it('leave out what is not shared instead of showing zero', () => {
    const entries = [makeEntry('sleep', '2026-03-05T08:00', {}, '2026-03-05T10:00')];
    const sees = seesOf({ sees: ['sleep'] });
    const labels = checkupFigures(makeChild(), entries, 'metric', now, 7, sees).figures.map((f) => f.label);
    expect(labels).toEqual(['Sleep']);
    expect(checkupReport(makeChild(), entries, 'metric', now, 7, sees)).not.toContain('Feeds');
    expect(checkupFigures(makeChild(), entries, 'metric', now, 7, seesAll).figures.map((f) => f.label)).toContain('Feeds');
  });

  it('write no daily summary into the calendar', () => {
    const baby = makeChild();
    const input = {
      children: [baby], appointments: [], routines: [], unitSystem: 'metric' as const, now,
      entries: [makeEntry('sleep', '2026-03-05T08:00', {}, '2026-03-05T10:00', baby.id)],
      include: { appointments: true, routines: true, dailySummary: true },
    };
    expect(planEvents(input)).toHaveLength(1);
    expect(planEvents({ ...input, partlySeen: [baby.id] })).toHaveLength(0);
  });
});
