import { createClient } from '@supabase/supabase-js';

export const locations = ['Lab', 'Pharmacy', 'Alder Ward', 'Birch Ward', 'Cedar Ward'];
export const categories = ['Power', 'Water', 'Medical gases', 'Suction', 'Lifts', 'HVAC', 'IT/network', 'Phones', 'Equipment', 'Other'];
export type Role = 'coordinator' | 'responder' | 'ward';
export type Status = 'Reported' | 'Assigned' | 'In progress' | 'Awaiting ward verification' | 'Verified';
export type Pair = { id: string; incident_id: string; service: string; category: string; location: string; owner: string | null; status: Status; revision: number };
export type PairEvent = { pair_id: string; revision: number; actor: string; action: string; note: string; status: Status; recorded_at: string };
export type Incident = { id: string; title: string };
export type Person = { user_id: string; label: string };
export type Snapshot = {
  member: Person & { role: Role; location: string | null };
  pairs: Pair[]; incidents: Incident[]; events: PairEvent[]; people: Person[];
};
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = import.meta.env;
const supabase = url && key ? createClient(url, key, { auth: { storage: sessionStorage } }) : null;
export const localDemo = !supabase;

export class Rejected extends Error {
  denied = false;
}
let signingIn: Promise<void> | undefined;
function signIn() {
  signingIn ??= (async () => {
    if (!supabase) return;
    const session = await supabase.auth.getSession();
    if (session.error) throw session.error;
    if (!session.data.session) {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
    }
  })().catch(error => {
    signingIn = undefined;
    throw error;
  });
  return signingIn;
}

export async function request<T>(operation: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) {
    let token = sessionStorage.getItem('desk-session');
    if (!token) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem('desk-session', token);
    }
    const response = await fetch('/api/demo', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ operation, args }), signal: AbortSignal.timeout(10000),
    });
    if (!response.ok && response.status !== 400) throw new Error('Demo server unavailable');
    const data = await response.json();
    if (data.error) {
      const error = new Rejected(data.error);
      error.denied = operation === 'snapshot' && data.error.startsWith('Drill access denied');
      throw error;
    }
    return data.result;
  }
  await signIn();
  if (operation === 'snapshot') {
    const drill = String(args.drill);
    const result = await Promise.all([
      supabase.from('members').select('*').eq('drill_id', drill).maybeSingle(),
      supabase.from('pairs').select('*').eq('drill_id', drill).order('service').order('id'),
      supabase.from('incidents').select('*').eq('drill_id', drill),
      supabase.from('events').select('*').eq('drill_id', drill).order('revision', { ascending: false }),
      supabase.rpc('drill_people', { d: drill }),
    ]);
    for (const { error } of result) if (error) throw error;
    const [member, pairs, incidents, events, people] = result.map(part => part.data);
    if (!member) {
      const error = new Rejected('Drill access denied or expired');
      error.denied = true;
      throw error;
    }
    return { member, pairs, incidents, events, people } as T;
  }
  const { data, error, status } = await supabase.rpc(operation, args).abortSignal(AbortSignal.timeout(10000));
  if (error) {
    if (status >= 400 && status < 500) throw new Rejected(error.message);
    throw new Error(error.message);
  }
  return data as T;
}

export function watch(drill: string, refresh: () => void, connection: (live: boolean) => void) {
  if (!supabase) {
    connection(true);
    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
  }
  const client = supabase;
  let stop = false;
  let channel: ReturnType<typeof client.channel> | undefined;
  void signIn().then(async () => {
    await client.realtime.setAuth();
    if (stop) return;
    channel = client.channel('drill:' + drill, { config: { private: true } })
      .on('broadcast', { event: 'refresh' }, refresh)
      .subscribe(status => connection(status === 'SUBSCRIBED'));
  }).catch(() => connection(false));
  return () => {
    stop = true;
    if (channel) void client.removeChannel(channel);
  };
}

export const latest = (snapshot: Snapshot, pair: Pair) => snapshot.events.find(event => event.pair_id === pair.id);
export const ownerName = (snapshot: Snapshot, pair: Pair) =>
  pair.owner ? snapshot.people.find(person => person.user_id === pair.owner)?.label ?? 'Owner unknown' : 'Unassigned';
export const formatTime = (timestamp: string) => new Date(timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' });
