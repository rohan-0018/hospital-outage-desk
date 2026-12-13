import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { asUser, openDemo } from '../scripts/demo.mjs';

let db: Awaited<ReturnType<typeof openDemo>>;
beforeAll(async () => { db = await openDemo(); }, 30000);
afterAll(async () => { await db?.close(); });

async function oneCommits(attempts: Promise<unknown>[]) {
  const results = await Promise.allSettled(attempts);
  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
  const rejected = results.find(result => result.status === 'rejected');
  expect(rejected?.reason.message).toMatch(/Record changed/);
  return results.findIndex(result => result.status === 'fulfilled');
}

test('database enforces ownership, local verification, revisions and drill scope', async () => {
  const coordinator = randomUUID();
  const responder = randomUUID();
  const ward = randomUUID();
  const otherWard = randomUUID();
  const outsider = randomUUID();
  const sql = async (user: string, query: string, params: unknown[] = []) =>
    asUser(db, user, tx => tx.query(query, params));
  const drill = (await sql(coordinator, 'select new_drill() as id')).rows[0].id;
  async function add(user: string, role: string, place: string | null) {
    const { token } = (await sql(coordinator, 'select make_invite($1,$2,$3) as token', [drill, role, place])).rows[0];
    await sql(user, 'select accept_invite($1)', [token]);
    await expect(sql(outsider, 'select accept_invite($1)', [token])).rejects.toThrow(/used/);
  }
  await add(responder, 'responder', null);
  await add(ward, 'ward', 'Lab');
  await add(otherWard, 'ward', 'Pharmacy');

  const { id } = (await sql(coordinator, 'select report_outage($1,$2,$3,$4,$5,$6) as id',
    [drill, 'Fictional outage', 'Lab network', 'IT/network', 'Lab', 'Terminal offline'])).rows[0];
  const change = (user: string, revision: number, action: string, assigned: string | null = null) =>
    sql(user, 'select change_pair($1,$2,$3,$4,$5,$6)', [drill, id, revision, action, 'Drill note', assigned]);
  await expect(sql(ward, 'update pairs set status=\'Verified\'')).rejects.toThrow(/permission denied/);
  await expect(change(coordinator, 1, 'assign', outsider)).rejects.toThrow(/not permitted/);
  await change(coordinator, 1, 'assign', responder);
  await expect(change(responder, 2, 'ready')).rejects.toThrow(/not permitted/);
  await change(responder, 2, 'acknowledge');
  await expect(change(responder, 2, 'ready')).rejects.toThrow(/Record changed/);
  await change(responder, 3, 'ready');
  await expect(change(otherWard, 4, 'pass')).rejects.toThrow(/access denied/);
  await expect(change(coordinator, 4, 'pass')).rejects.toThrow(/not permitted/);
  expect((await sql(outsider, 'select * from pairs where drill_id=$1', [drill])).rows).toEqual([]);
  await change(ward, 4, 'fail');
  await change(responder, 5, 'ready');
  await change(ward, 6, 'pass');
  await change(ward, 7, 'reopen');
  expect((await sql(coordinator, 'select status, revision from pairs where id=$1', [id])).rows)
    .toEqual([{ status: 'In progress', revision: 8 }]);
  expect((await sql(coordinator, 'select action from events where pair_id=$1 and action in (\'pass\',\'fail\') order by revision', [id])).rows)
    .toEqual([{ action: 'fail' }, { action: 'pass' }]);
});

test('seeded pairs share an incident and reject duplicates and foreign drill references', async () => {
  const coordinator = randomUUID();
  const other = randomUUID();
  const sql = (user: string, query: string, params: unknown[] = []) => asUser(db, user, tx => tx.query(query, params));
  const { id } = (await sql(coordinator, 'select start_seeded_drill() as id')).rows[0];
  const { id: otherDrill } = (await sql(other, 'select new_drill() as id')).rows[0];
  const { result } = (await sql(coordinator, 'select drill_snapshot($1) as result', [id])).rows[0];
  expect(Date.parse(result.drill_started_at)).toBeLessThanOrEqual(Date.parse(result.read_at));
  expect(result.incidents).toHaveLength(1);
  expect(result.pairs.map(pair => [pair.service, pair.location])).toEqual([
    ['Lab network', 'Lab'], ['Pharmacy lift', 'Pharmacy'],
  ]);
  expect((await sql(other, 'select drill_snapshot($1) as result', [id])).rows[0].result).toBeNull();
  const parent = result.incidents[0].id;
  const add = (user: string, drill: string, service: string, category: string, location: string) =>
    sql(user, 'select add_outage_pair($1,$2,$3,$4,$5,$6)', [drill, parent, service, category, location, 'Fictional note']);
  await expect(add(other, otherDrill, 'Lab network', 'IT/network', 'Lab')).rejects.toThrow(/unavailable/);
  await expect(add(coordinator, id, 'lab network', 'IT/network', 'Lab')).rejects.toThrow(/duplicate/);
  for (const category of ['Power', 'Water', 'Medical gases', 'Suction', 'Lifts', 'HVAC', 'IT/network', 'Phones', 'Equipment', 'Other']) {
    await add(coordinator, id, 'Drill ' + category, category, 'Alder Ward');
  }
  expect((await sql(coordinator, 'select * from pairs where drill_id=$1 and incident_id=$2', [id, parent])).rows).toHaveLength(12);
});

test('concurrent updates and duplicate verification produce one committed event per revision', async () => {
  const coordinator = randomUUID();
  const responder = randomUUID();
  const ward = randomUUID();
  const sql = (user: string, query: string, params: unknown[] = []) => asUser(db, user, tx => tx.query(query, params));
  const { id: drill } = (await sql(coordinator, 'select start_seeded_drill() as id')).rows[0];
  for (const [user, role, place] of [[responder, 'responder', null], [ward, 'ward', 'Lab']]) {
    const { token } = (await sql(coordinator, 'select make_invite($1,$2,$3) as token', [drill, role, place])).rows[0];
    await sql(user!, 'select accept_invite($1)', [token]);
  }
  const { id: item } = (await sql(coordinator, "select id from pairs where drill_id=$1 and location='Lab'", [drill])).rows[0];
  const change = (user: string, revision: number, action: string, note: string, assigned: string | null = null) =>
    sql(user, 'select change_pair($1,$2,$3,$4,$5,$6)', [drill, item, revision, action, note, assigned]);

  await change(coordinator, 1, 'assign', 'Assigned the lab network', responder);
  await change(responder, 2, 'acknowledge', 'Accepted');
  const notes = ['First concurrent repair update', 'Second concurrent repair update'];
  const winner = await oneCommits(notes.map(note => change(responder, 3, 'update', note)));
  await change(responder, 4, 'ready', 'Ready for the local check');
  await oneCommits(Array.from({ length: 2 }, () => change(ward, 5, 'pass', 'Lab terminal check passed')));
  const { rows: [{ result }] } = await sql(coordinator, 'select drill_snapshot($1) as result', [drill]);
  expect(result.pairs.map(pair => [pair.service, pair.status, pair.revision])).toEqual([
    ['Lab network', 'Verified', 6],
    ['Pharmacy lift', 'Reported', 1],
  ]);
  const events = result.events.filter(event => event.pair_id === item);
  expect(events.map(event => event.revision)).toEqual([6, 5, 4, 3, 2, 1]);
  expect(events.filter(event => event.action === 'update').map(event => event.note)).toEqual([notes[winner]]);
  expect(events.filter(event => event.action === 'pass')).toHaveLength(1);

  await change(coordinator, 6, 'reopen', 'The lab terminal lost its connection again');
  await expect(change(ward, 5, 'pass', 'Delayed first check')).rejects.toThrow(/Record changed/);
  await change(responder, 7, 'ready', 'Ready for a new local check');
  await expect(change(ward, 5, 'pass', 'Delayed first check')).rejects.toThrow(/Record changed/);
  const { rows: [{ result: reopened }] } = await sql(coordinator, 'select drill_snapshot($1) as result', [drill]);
  expect(reopened.pairs.find(pair => pair.id === item))
    .toMatchObject({ status: 'Awaiting ward verification', revision: 8 });
  expect(reopened.events.filter(event => event.pair_id === item && event.action === 'pass')).toHaveLength(1);
});

test('persistent demo reload retains outage history and identity isolation', async () => {
  const path = await mkdtemp(join(tmpdir(), 'outage-desk-test-'));
  const coordinator = randomUUID();
  const visitor = randomUUID();
  let store: Awaited<ReturnType<typeof openDemo>> | undefined;
  try {
    store = await openDemo(path);
    const create = (user: string) => asUser(store!, user, tx => tx.query('select start_seeded_drill() as id'));
    const { rows: [{ id: drill }] } = await create(coordinator);
    const { rows: [{ id: otherDrill }] } = await create(visitor);
    await asUser(store, coordinator, async tx => {
      const { rows: [{ id: parent }] } = await tx.query('select id from incidents where drill_id=$1', [drill]);
      await tx.query('select add_outage_pair($1,$2,$3,$4,$5,$6)',
        [drill, parent, 'Lab phones', 'Phones', 'Lab', 'Fictional extension is unavailable']);
    });
    await store.close();
    store = undefined;

    store = await openDemo(path);
    const snapshot = async (user: string, id: string) => {
      const { rows: [{ result }] } = await asUser(store!, user, tx => tx.query('select drill_snapshot($1) as result', [id]));
      return result;
    };
    const recovered = await snapshot(coordinator, drill);
    const pair = recovered.pairs.find(item => item.service === 'Lab phones');
    expect(pair).toMatchObject({ status: 'Reported', revision: 1 });
    expect(recovered.events.find(event => event.pair_id === pair.id))
      .toMatchObject({ note: 'Fictional extension is unavailable', action: 'report' });
    expect(await snapshot(visitor, drill)).toBeNull();
    expect(await snapshot(coordinator, otherDrill)).toBeNull();
    expect((await snapshot(visitor, otherDrill)).pairs).toHaveLength(2);
  } finally {
    await store?.close();
    await rm(path, { recursive: true, force: true });
  }
});

test.skipIf(process.env.DRILL_TEST_BACKEND !== 'supabase')('live Supabase accepts one of two competing writes per revision', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  const { loadEnv } = await import('vite');
  const env = loadEnv('development', process.cwd(), 'VITE_SUPABASE_');
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Configure the local Supabase test backend first');
  const clients: SupabaseClient[] = [];
  async function signIn() {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.signInAnonymously();
    if (error) throw error;
    clients.push(client);
    return { client, id: data.user!.id };
  }
  type Client = Awaited<ReturnType<typeof signIn>>['client'];
  async function rpc(client: Client, name: string, args: Record<string, unknown> = {}) {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(error.message);
    return data;
  }
  const coordinator = await signIn();
  try {
    const drill = await rpc(coordinator.client, 'start_seeded_drill');
    const responder = await signIn();
    const ward = await signIn();
    async function invite(staff: Client, role: string, place: string | null) {
      const token = await rpc(coordinator.client, 'make_invite', { d: drill, staff_role: role, place });
      await rpc(staff, 'accept_invite', { token });
    }
    await invite(responder.client, 'responder', null);
    await invite(ward.client, 'ward', 'Lab');
    const read = () => rpc(coordinator.client, 'drill_snapshot', { d: drill });
    const item = (await read()).pairs.find(pair => pair.location === 'Lab').id;
    const change = (client: Client, expected: number, operation: string, note: string, assigned: string | null = null) =>
      rpc(client, 'change_pair', { d: drill, item, expected, operation, note, assigned });

    await change(coordinator.client, 1, 'assign', 'Lab assignment', responder.id);
    await change(responder.client, 2, 'acknowledge', 'Accepted');
    await oneCommits([
      change(responder.client, 3, 'update', 'First competing repair note'),
      change(responder.client, 3, 'update', 'Second competing repair note'),
    ]);
    await change(responder.client, 4, 'ready', 'Ready for local confirmation');
    await oneCommits([
      change(ward.client, 5, 'pass', 'Local test succeeded'),
      change(ward.client, 5, 'pass', 'Local test succeeded'),
    ]);
    const state = await read();
    expect(Date.parse(state.drill_started_at)).toBeLessThanOrEqual(Date.parse(state.read_at));
    expect(state.pairs.map(pair => [pair.location, pair.status])).toEqual([['Lab', 'Verified'], ['Pharmacy', 'Reported']]);
    expect(state.events.filter(event => event.pair_id === item && event.action === 'pass')).toHaveLength(1);
    await change(coordinator.client, 6, 'reopen', 'Lost local connectivity again');
    await expect(change(ward.client, 5, 'pass', 'Delayed first check')).rejects.toThrow(/Record changed/);
    await change(responder.client, 7, 'ready', 'Ready for another local check');
    await expect(change(ward.client, 5, 'pass', 'Delayed first check')).rejects.toThrow(/Record changed/);
    expect((await read()).pairs.find(pair => pair.id === item))
      .toMatchObject({ status: 'Awaiting ward verification', revision: 8 });
  } finally {
    await Promise.all(clients.map(client => client.auth.signOut({ scope: 'local' })));
  }
}, 30000);

test('evening handoff seeds four repeatable statuses in independent drills', async () => {
  const first = randomUUID();
  const second = randomUUID();
  const sql = (user: string, query: string, args: unknown[] = []) => asUser(db, user, tx => tx.query(query, args));
  const start = async (user: string) => (await sql(user, 'select start_evening_handoff() as id')).rows[0].id;
  const read = async (user: string, id: string) =>
    (await sql(user, 'select drill_snapshot($1) as snapshot', [id])).rows[0].snapshot;
  const firstDrill = await start(first);
  const secondDrill = await start(second);
  expect(firstDrill).not.toBe(secondDrill);
  expect(await read(second, firstDrill)).toBeNull();
  expect(await read(first, secondDrill)).toBeNull();
  for (const view of [await read(first, firstDrill), await read(second, secondDrill)]) {
    expect(view.scenario).toBe('evening_handoff');
    expect(view.pairs.map(({ service, status }) => [service, status])).toEqual([
      ['Bedside phones', 'Reported'], ['Lab network', 'Verified'],
      ['Pharmacy lift', 'Awaiting ward verification'], ['Scheduling terminals', 'In progress'],
    ]);
    const old = view.pairs[0];
    expect(old.owner).toBeNull();
    expect(Date.parse(view.drill_started_at) - Date.parse(view.events.find(event => event.pair_id === old.id).recorded_at))
      .toBeGreaterThan(3 * 60 * 60 * 1000);
    const lab = view.pairs[1];
    expect(view.events.filter(event => event.pair_id === lab.id).map(({ action }) => action))
      .toEqual(['pass', 'ready', 'acknowledge', 'assign', 'report']);
  }
});
