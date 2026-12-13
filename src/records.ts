export const locations = ['Lab', 'Pharmacy', 'Alder Ward', 'Birch Ward', 'Cedar Ward'];
export const categories = ['Power', 'Water', 'Medical gases', 'Suction', 'Lifts', 'HVAC', 'IT/network', 'Phones', 'Equipment', 'Other'];
export type Role = 'coordinator' | 'responder' | 'ward';
export type Status = 'Reported' | 'Assigned' | 'In progress' | 'Awaiting ward verification' | 'Verified';
export type Pair = { id: string; incident_id: string; service: string; category: string; location: string; owner: string | null; status: Status; revision: number };
export type PairEvent = { pair_id: string; revision: number; actor: string; action: string; note: string; owner_label: string | null; status: Status; recorded_at: string };
export type Incident = { id: string; title: string };
export type Person = { user_id: string; label: string };
export type Snapshot = {
  scenario?: 'evening_handoff' | null;
  drill_started_at: string; read_at: string;
  member: Person & { role: Role; location: string | null };
  pairs: Pair[]; incidents: Incident[]; events: PairEvent[]; people: Person[];
};

export const latest = (snapshot: Snapshot, pair: Pair) => snapshot.events.find(event => event.pair_id === pair.id);
export const ownerName = (snapshot: Snapshot, pair: Pair) =>
  pair.owner ? snapshot.people.find(person => person.user_id === pair.owner)?.label ?? 'Owner unknown' : 'Unassigned';
