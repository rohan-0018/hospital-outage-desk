import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { asUser, openDemo } from '../scripts/demo.mjs';

let db: Awaited<ReturnType<typeof openDemo>>;
beforeAll(async () => { db = await openDemo(); }, 30000);
afterAll(async () => { await db?.close(); });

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
