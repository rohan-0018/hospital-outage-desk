import { isOpen, nextStep } from './handoff-logic';
import { ownerName, type Snapshot } from './records';

export type HandoffEntry = { service: string; location: string; owner: string; action: string };

const key = (service: string, location: string) =>
  JSON.stringify([service, location].map(value => value.trim().toLowerCase().replace(/\s+/g, ' ')));

export function scoreHandoff(snapshot: Snapshot, entries: HandoffEntry[]) {
  const expected = snapshot.pairs.filter(isOpen).map(pair => {
    const owner = ownerName(snapshot, pair);
    return { pair, owner, action: nextStep(pair, owner).action };
  });
  const remaining = new Map(expected.map(row => [key(row.pair.service, row.pair.location), row]));
  const extra: HandoffEntry[] = [];
  const matched = entries.flatMap(entry => {
    if (![entry.service, entry.location, entry.owner, entry.action].some(value => value.trim())) return [];
    const id = key(entry.service, entry.location);
    const row = remaining.get(id);
    if (!row) {
      extra.push(entry);
      return [];
    }
    remaining.delete(id);
    return [{ ...row, ownerCorrect: entry.owner === row.owner, actionCorrect: entry.action === row.action }];
  });
  return {
    expected, matched, extra, missed: [...remaining.values()],
    correctActions: matched.filter(row => row.actionCorrect).length,
    correctOwners: matched.filter(row => row.ownerCorrect).length,
  };
}
