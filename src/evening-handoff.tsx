import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { scoreHandoff, type HandoffEntry } from './evening-score';
import { handoffActions } from './handoff-logic';
import { ShiftHandoff } from './handoff';
import { locations, type Snapshot } from './records';

type Draft = HandoffEntry & { id: number };
const emptyRow = (id: number): Draft => ({ id, service: '', location: '', owner: '', action: '' });

export function EveningHandoff({ snapshot, live, children }: {
  snapshot: Snapshot; live: boolean; children: (source: Snapshot) => ReactNode;
}) {
  const [attempt, setAttempt] = useState<{ started: number; snapshot: Snapshot }>();
  const [rows, setRows] = useState<Draft[]>([emptyRow(0)]);
  const [result, setResult] = useState<{ elapsed: number; score: ReturnType<typeof scoreHandoff> }>();
  const nextId = useRef(1);
  const owners = [...new Set(['Unassigned', ...(attempt?.snapshot ?? snapshot).people.map(person => person.label)])];

  function edit(id: number, field: keyof HandoffEntry, value: string) {
    setRows(current => current.map(row => row.id === id ? { ...row, [field]: value } : row));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (attempt && !result) {
      setResult({ elapsed: (performance.now() - attempt.started) / 1000, score: scoreHandoff(attempt.snapshot, rows) });
    }
  }

  return <>
    <section className="panel form-panel" aria-labelledby="evening-task">
      <h2 id="evening-task">Handoff task</h2>
      <p>Identify every unresolved service. Enter its location, its assigned responder or unassigned state, and its next action. Submit one row per unresolved service and location.</p>
      {!attempt && <button className="primary" disabled={!live} onClick={() => setAttempt({ started: performance.now(), snapshot })}>Start timer</button>}
      {attempt && !result && <p role="status">Timer running</p>}
      {result && <div role="status">
        <p>Elapsed time <strong>{result.elapsed.toFixed(1)} seconds</strong></p>
        <ul>
          <li>Missed items <strong>{result.score.missed.length}</strong></li>
          <li>Extra items <strong>{result.score.extra.length}</strong></li>
          <li>Correct next actions <strong>{result.score.correctActions} of {result.score.expected.length}</strong></li>
          <li>Correct owners <strong>{result.score.correctOwners} of {result.score.expected.length}</strong></li>
        </ul>
      </div>}
    </section>
    {result && <section className="panel form-panel" aria-labelledby="evening-score">
      <h2 id="evening-score">Answer key</h2>
      <ul>{result.score.expected.map(({ pair, owner, action }) => {
        const matched = result.score.matched.find(row => row.pair.id === pair.id);
        return <li key={pair.id}>
          <a href={'#' + pair.id}>{pair.service} · {pair.location}</a> · {owner} · {action}
          <small>{matched ? `Owner ${matched.ownerCorrect ? 'correct' : 'incorrect'} · Next action ${matched.actionCorrect ? 'correct' : 'incorrect'}` : 'Missed item'}</small>
        </li>;
      })}</ul>
      {result.score.extra.length > 0 && <>
        <h3>Extra items submitted</h3>
        <ul>{result.score.extra.map((entry, index) =>
          <li key={index}>{entry.service.trim() || 'Missing service'} · {entry.location || 'Missing location'}</li>
        )}</ul>
      </>}
    </section>}
    {attempt && <>
      {children(attempt.snapshot)}
      <ShiftHandoff snapshot={attempt.snapshot} />
      {!result && <section className="panel form-panel" aria-labelledby="evening-entry">
        <h2 id="evening-entry">Your handoff</h2>
        <form onSubmit={submit}>
          {rows.map((row, index) => <fieldset className="handoff-entry" key={row.id}>
            <legend>Handoff row {index + 1}</legend>
            <label>Service<input value={row.service} maxLength={100} onChange={event => edit(row.id, 'service', event.target.value)} /></label>
            <label>Location<select value={row.location} onChange={event => edit(row.id, 'location', event.target.value)}>
              <option value="">Choose location</option>
              {locations.map(place => <option key={place}>{place}</option>)}
            </select></label>
            <label>Assigned responder<select value={row.owner} onChange={event => edit(row.id, 'owner', event.target.value)}>
              <option value="">Choose responder</option>
              {owners.map(owner => <option key={owner}>{owner}</option>)}
            </select></label>
            <label>Next action<select value={row.action} onChange={event => edit(row.id, 'action', event.target.value)}>
              <option value="">Choose action</option>
              {Object.values(handoffActions).map(action => <option key={action}>{action}</option>)}
            </select></label>
            <button type="button" onClick={() => setRows(current => current.filter(item => item.id !== row.id))}>Remove row {index + 1}</button>
          </fieldset>)}
          <div className="button-row">
            <button type="button" onClick={() => {
              const row = emptyRow(nextId.current++);
              setRows(current => [...current, row]);
            }}>Add row</button>
            <button className="primary">Submit handoff</button>
          </div>
        </form>
      </section>}
    </>}
  </>;
}
