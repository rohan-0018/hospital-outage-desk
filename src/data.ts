import { createClient } from '@supabase/supabase-js';

export * from './records';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = import.meta.env;
const supabase = import.meta.env.MODE !== 'demo' && url && key ? createClient(url, key, { auth: { storage: sessionStorage } }) : null;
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
  const read = operation === 'snapshot';
  const { data, error, status } = await supabase.rpc(read ? 'drill_snapshot' : operation,
    read ? { d: args.drill } : args).abortSignal(AbortSignal.timeout(10000));
  if (read && !error && !data) {
    const denied = new Rejected('Drill access denied or expired');
    denied.denied = true;
    throw denied;
  }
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

const localTime = new Intl.DateTimeFormat(undefined, {
  year: 'numeric', month: 'short', day: 'numeric',
  hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'shortOffset',
});
export const formatTime = (timestamp: string) => localTime.format(new Date(timestamp));
export const localTimeZone = localTime.resolvedOptions().timeZone;
