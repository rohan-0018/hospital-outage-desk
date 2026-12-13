import { useState, type FormEvent } from 'react';
import { answer, evidenceQuestion, locationReply, type Answer } from './chat-answer';
import { formatTime, localTimeZone, ownerName, request, type Snapshot } from './data';
import { timestampValue } from './handoff-logic';

const examples = [
  'What changed since 2 pm?',
  'Which wards still need to verify repairs?',
  'Which open items have no assigned responder?',
  'Who needs to act next on the pharmacy lift, and why?',
  'Show the evidence behind that answer.',
];

const recordVersion = (snapshot: Snapshot) =>
  JSON.stringify(snapshot.pairs.map(pair => [pair.id, pair.revision]));

function ChatTime({ value }: { value: string }) {
  return <time dateTime={value}>{formatTime(value)}</time>;
}

type Response = { snapshot: Snapshot; question: string; asked: string; result: Answer };

export function Chat({ drill, live, current }: { drill: string; live: boolean; current: Snapshot }) {
  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState<Response>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!live || loading || !question.trim()) return;
    const asked = question.trim();
    setLoading(true);
    setResponse(undefined);
    setError('');
    try {
      const snapshot = await request<Snapshot>('snapshot', { drill });
      let query = asked;
      let result: Answer;
      const place = response?.result.ambiguous && locationReply(asked);
      if (evidenceQuestion(asked)) {
        if (!response || response.result.ambiguous) {
          result = { text: 'Ask a question about an outage first so I have a record or update to cite.', citations: [] };
        } else if (recordVersion(response.snapshot) !== recordVersion(snapshot)) {
          result = { text: 'The visible records have changed. Ask the original question again for current evidence.', citations: [] };
        } else if (response.result.citations.length === 0) {
          result = { ...response.result, text: 'The previous query returned no records or updates to cite.' };
        } else {
          result = { ...response.result, text: 'These records and recorded updates support the previous answer.', sources: true };
        }
      } else {
        if (place && response) query = response.question + ' at ' + place;
        result = answer(query, snapshot);
      }
      setResponse({ snapshot, question: query, asked, result });
    } catch {
      setError('The current answer is unknown because I could not read the records. Reconnect and ask again.');
    } finally {
      setLoading(false);
    }
  }
  const recordsChanged = response &&
    timestampValue(current.read_at) >= timestampValue(response.snapshot.read_at) &&
    recordVersion(response.snapshot) !== recordVersion(current);
  return <section className="panel form-panel" data-refresh-focus><h2 tabIndex={-1} data-focus-fallback>Ask the outage desk</h2>
    <p>Read-only answers from the incident records visible to you. Times without a date use the drill’s start date in {localTimeZone}.</p>
    <div className="chat-examples">{examples.map(example =>
      <button key={example} type="button" onClick={() => setQuestion(example)}>{example}</button>)}</div>
    <form onSubmit={ask}>
      <label>Question<input value={question} onChange={event => setQuestion(event.target.value)} required maxLength={240} /></label>
      <button className="primary" disabled={!live || loading}>Ask</button>
    </form>
    <p className="visually-hidden" role="status">{loading ? 'Reading records.' :
      error ? 'Answer unavailable.' : recordsChanged ? 'Answer expired.' :
      response && live ? 'Answer ready.' : ''}</p>
    <div>
      {loading && <p>Reading incident records…</p>}
      {!live && <p>Disconnected. Reconnect to read current incident records.</p>}
      {error && <p>{error}</p>}
      {recordsChanged && <p>Outage records have changed. Ask again for the current answer.</p>}
      {response && !recordsChanged && <div className="answer">
        <strong>{response.asked}</strong>
        <p>{response.result.text}</p>
        <small>{live ? 'Records read' : 'Stale answer · records last read'} <ChatTime value={response.snapshot.read_at} /> · {localTimeZone}</small>
        {response.result.range && <small>
          After <ChatTime value={response.result.range.start} /> through <ChatTime value={response.result.range.end} />
        </small>}
        {response.result.citations.length > 0 && <ul>{response.result.citations.map(({ pair, event, reason }) => {
          const incident = response.snapshot.incidents.find(item => item.id === pair.incident_id);
          const historical = Boolean(response.result.range);
          return <li key={pair.id + '/' + (historical ? event?.revision : '')}>
            <a href={'#' + pair.id}>{pair.service} · {pair.location}</a>
            {!response.result.ambiguous && <> · {historical ? event?.status : pair.status}
              {!historical && <> · {ownerName(response.snapshot, pair)}</>}</>}
            {incident && <small>{incident.title}</small>}
            {reason && <p>{reason}</p>}
            {event ? <small>
              <a href={'#' + pair.id + '/' + event.revision}>Source update</a> · <ChatTime value={event.recorded_at} />
              {(response.result.sources || historical) && <> · {event.actor} · {event.status}</>} · {event.note}
            </small> : !response.result.ambiguous && <small>Latest update time and details are unknown.</small>}
          </li>;
        })}</ul>}
      </div>}
    </div>
  </section>;
}
