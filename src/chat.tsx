import { useState, type FormEvent } from 'react';
import { formatTime, latest, locations, ownerName, request, type Pair, type Snapshot } from './data';

export const examples = [
  'What is still down?',
  'Who owns the pharmacy lift repair?',
  'Which repairs are waiting for ward verification?',
];

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function answer(question: string, snapshot: Snapshot) {
  const query = normalize(question);
  const contains = (term: string) => (' ' + query + ' ').includes(' ' + normalize(term) + ' ');
  const places = locations.filter(contains);
  const scoped = places.length ? snapshot.pairs.filter(pair => places.includes(pair.location)) : snapshot.pairs;
  const named = scoped.filter(pair => contains(pair.service));
  const result = (text: string, pairs: Pair[] = []) => ({ text, pairs });
  if (/\b(owner|owns|assigned|responsible)\b/.test(query)) {
    if (named.length > 1) return result('Which service location or incident do you mean?', named);
    if (!named.length) return result('The owner is unknown. I found no matching service record in your view.');
    return result(ownerName(snapshot, named[0]) + ' · ' + named[0].status, named);
  }
  if (/\b(waiting|awaiting|pending)\b/.test(query) && /\b(verification|verify|check)\b/.test(query)) {
    if (!named.length && !/^(what|which|list|show|any)\b/.test(query)) {
      return result('The verification state is unknown. I found no matching service record in your view.');
    }
    const waiting = (named.length ? named : scoped).filter(pair => pair.status === 'Awaiting ward verification');
    return result(waiting.length ? 'Repair is ready for a local check on these records.' :
      'No matching repairs in your view are recorded as awaiting ward verification.', waiting);
  }
  if (/\b(down|unresolved|open outages)\b/.test(query) && !named.length && /^(what|which|list|show|any)\b/.test(query)) {
    const open = scoped.filter(pair => pair.status !== 'Verified');
    return result(open.length ? 'These services are unresolved. Items awaiting ward verification have no confirmed local recovery.' :
      'No unresolved service records are visible to you.', open);
  }
  if (/\b(verify|verified|recovery|recovered|status|down|verification|confirmed)\b/.test(query)) {
    if (named.length > 1) return result('Which service location or incident do you mean?', named);
    if (!named.length) return result('The current status is unknown. I found no matching service record in your view.');
    const pair = named[0];
    return result(pair.status === 'Verified' ? 'The ward recorded a passing local check.' :
      'Local recovery is unconfirmed. The recorded status is ' + pair.status + '.', named);
  }
  return result('I can answer questions about outage status, owners, and ward verification. Try one of the examples.');
}

function recordVersion(snapshot: Snapshot) {
  return JSON.stringify(snapshot.pairs.map(pair => [pair.id, pair.revision]));
}

export function Chat({ drill, live, current }: { drill: string; live: boolean; current: Snapshot }) {
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const [response, setResponse] = useState<{ snapshot: Snapshot; text: string; pairs: Pair[]; readAt: string }>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!live || !question.trim()) return;
    setLoading(true);
    setResponse(undefined);
    setError('');
    setAsked(question.trim());
    try {
      const snapshot = await request<Snapshot>('snapshot', { drill });
      setResponse({ snapshot, ...answer(question, snapshot), readAt: new Date().toISOString() });
    } catch {
      setError('The current answer is unknown because I could not read the records. Reconnect and ask again.');
    } finally {
      setLoading(false);
    }
  }
  const recordsChanged = response && recordVersion(response.snapshot) !== recordVersion(current);
  return <section className="panel form-panel"><h2>Ask the outage desk</h2>
    <p>Read-only answers from the incident records visible to you.</p>
    <div className="chat-examples">{examples.map(example =>
      <button key={example} type="button" onClick={() => setQuestion(example)}>{example}</button>)}</div>
    <form onSubmit={ask}>
      <label>Question<input value={question} onChange={event => setQuestion(event.target.value)} required maxLength={240} /></label>
      <button className="primary" disabled={!live || loading}>Ask</button>
    </form>
    <div aria-live="polite">
      {loading && <p>Reading incident records…</p>}
      {error && <p>{error}</p>}
      {recordsChanged && <p>Outage records have changed. Ask again for the current answer.</p>}
      {response && !recordsChanged && <div className="answer">
        <strong>{asked}</strong>
        <p>{response.text}</p>
        <small>{live ? 'Records read' : 'Stale answer · records last read'} <time dateTime={response.readAt}>{formatTime(response.readAt)}</time></small>
        <ul>{response.pairs.map(pair => {
          const evidence = latest(response.snapshot, pair);
          const incident = response.snapshot.incidents.find(item => item.id === pair.incident_id);
          return <li key={pair.id}>
            <a href={'#' + pair.id}>{pair.service} · {pair.location}</a> · {pair.status} · {ownerName(response.snapshot, pair)}
            {incident && <small>{incident.title}</small>}
            {evidence ? <small><a href={'#' + pair.id + '/' + evidence.revision}>Source update</a> · <time dateTime={evidence.recorded_at}>{formatTime(evidence.recorded_at)}</time> · {evidence.note}</small>
              : <small>Latest update time and details are unknown.</small>}
          </li>;
        })}</ul>
      </div>}
    </div>
  </section>;
}
