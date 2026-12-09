import { expect, test } from 'vitest';
import { answer } from '../src/chat-answer';
import type { Pair, PairEvent, Snapshot } from '../src/records';

const day = new Date(2026, 11, 9, 9);
const hour = (value: number) => new Date(2026, 11, 9, value).toISOString();
const lab: Pair = {
  id: 'lab-network', incident_id: 'incident', service: 'Lab network', category: 'IT/network',
  location: 'Lab', owner: 'responder', status: 'Verified', revision: 5,
};
const pharmacy: Pair = {
  id: 'pharmacy-lift', incident_id: 'incident', service: 'Pharmacy lift', category: 'Lifts',
  location: 'Pharmacy', owner: 'responder', status: 'Awaiting ward verification', revision: 4,
};
const wardLift: Pair = {
  ...pharmacy, id: 'ward-lift', service: 'Lift', location: 'Alder Ward',
  owner: null, status: 'Reported', revision: 1,
};
function event(pair: Pair, recorded_at: string, fields: Partial<PairEvent> = {}): PairEvent {
  return {
    pair_id: pair.id, revision: pair.revision, actor: 'Fictional staff', action: 'change',
    note: 'Drill update', owner_label: null, status: pair.status, recorded_at, ...fields,
  };
}
const snapshot: Snapshot = {
  drill_started_at: day.toISOString(), read_at: hour(17),
  member: { user_id: 'coordinator', label: 'Desk coordinator', role: 'coordinator', location: null },
  pairs: [lab, pharmacy, wardLift], incidents: [],
  events: [event(lab, hour(16)), event(pharmacy, hour(15)), event(wardLift, hour(9))],
  people: [{ user_id: 'responder', label: 'Repair responder' }],
};

test('generic lift is ambiguous even when one record is named Lift', () => {
  const ambiguous = answer('Who needs to act next on the lift?', snapshot);
  expect(ambiguous.ambiguous).toBe(true);
  expect(ambiguous.citations.map(row => row.pair.location)).toEqual(['Pharmacy', 'Alder Ward']);
  expect(answer('Who needs to act next on the lift at Pharmacy?', snapshot).citations[0].pair).toEqual(pharmacy);
});

test('partial recovery separates assigned responders from the next local actor', () => {
  expect(answer('Which wards still need to verify repairs?', snapshot).citations.map(row => row.pair)).toEqual([pharmacy]);
  expect(answer('Which open items have no assigned responder?', snapshot).citations.map(row => row.pair)).toEqual([wardLift]);
  const [citation] = answer('Who needs to act next on the pharmacy lift, and why?', snapshot).citations;
  expect(citation.pair.owner).toBe('responder');
  expect(citation.reason).toContain('Pharmacy staff · Check local recovery');
  expect(citation.event).toMatchObject({ pair_id: pharmacy.id, revision: 4 });
  expect(answer('Who needs to act next on the Lab network?', snapshot).citations[0].reason).toContain('No action pending');
});

test('since uses the drill calendar date, excludes the start and includes the read boundary', () => {
  const start = hour(14);
  const end = hour(17);
  const input = {
    ...snapshot,
    read_at: end,
    events: [
      event(lab, end),
      event(pharmacy, start.replace('.000Z', '.000001Z'), { revision: 3, status: 'In progress' }),
      event(pharmacy, start, { revision: 2 }),
      event(pharmacy, new Date(Date.parse(start) - 1).toISOString(), { revision: 1 }),
      event(wardLift, end.replace('.000Z', '.000001Z')),
    ],
  };
  const result = answer('What changed since 2 p.m.?', input);
  expect(result.range).toEqual({ start, end });
  expect(result.citations.map(row => [row.pair.id, row.event?.revision])).toEqual([
    [lab.id, 5], [pharmacy.id, 3],
  ]);
  expect(answer('What changed since 2026-12-09 17:00?', input).text).toContain('No updates were recorded');
  expect(answer('What changed since 18:00?', input).text).toContain('after the records were read');
  expect(answer('What changed since 2026-02-30 14:00?', input).range).toBeUndefined();
  expect(answer('What changed since 00:00?', { ...input, read_at: new Date(2026, 11, 10, 1).toISOString() }).range?.start)
    .toBe(hour(0));
});

test('questions and time evidence cite only service records in the authorized snapshot', () => {
  const wardView: Snapshot = {
    ...snapshot, member: { user_id: 'staff', label: 'Lab staff', role: 'ward', location: 'Lab' },
    pairs: [lab],
  };
  expect(answer('Who needs to act next on the pharmacy lift?', wardView).citations).toEqual([]);
  expect(answer('Which wards still need to verify repairs?', wardView).citations).toEqual([]);
  expect(answer('What changed since 2 pm?', wardView).citations.map(row => row.pair)).toEqual([lab]);
});
