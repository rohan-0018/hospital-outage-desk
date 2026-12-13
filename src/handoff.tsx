import { useEffect, useRef, useState } from 'react';
import { isOpen, nextStep, timestampValue } from './handoff-logic';
import { formatTime, latest, localTimeZone, ownerName, type Pair, type Snapshot } from './data';

function initialCutoff() {
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  return new Date(hourAgo.getTime() - hourAgo.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

export function ShiftHandoff({ snapshot }: { snapshot: Snapshot }) {
  const [since, setSince] = useState(initialCutoff);
  const cutoff = Date.parse(since);
  const rows = snapshot.pairs.filter(isOpen)
    .sort((a, b) => Number(Boolean(a.owner)) - Number(Boolean(b.owner)));

  const previousPairs = useRef(snapshot.pairs);
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    const previous = new Map(previousPairs.current.map(pair => [pair.id, pair]));
    previousPairs.current = snapshot.pairs;
    const changed = snapshot.pairs.filter(pair => {
      const before = previous.get(pair.id);
      return (isOpen(pair) || (before && isOpen(before))) &&
        (!before || before.status !== pair.status || before.owner !== pair.owner);
    });
    const first = changed[0];
    if (!first) return;
    const count = rows.length + ' unresolved ' + (rows.length === 1 ? 'service' : 'services');
    const summary = changed.length === 1
      ? first.service + ' at ' + first.location + ' is ' + first.status + '. ' + ownerName(snapshot, first) + '.'
      : changed.length + ' services changed.';
    setAnnouncement('Handoff updated. ' + count + '. ' + summary);
  }, [snapshot, rows.length]);

  return <section className="panel list handoff" aria-labelledby="handoff-queue" data-refresh-focus>
    <h2 id="handoff-queue" tabIndex={-1} data-focus-fallback>Unresolved services <span>{rows.length}</span></h2>
    <p role="status" className="visually-hidden">{announcement}</p>
    <div className="handoff-controls">
      <label>Changed since
        <input type="datetime-local" step="1" value={since} onChange={event => setSince(event.target.value)} aria-describedby="handoff-time-help" />
      </label>
      <p id="handoff-time-help">Cutoff timezone {localTimeZone}. All unresolved services stay visible, with unassigned services first.</p>
    </div>
    {rows.length === 0 ? <p className="empty">No unresolved services in this drill.</p> :
      <ul className="pair-list">{rows.map(pair => {
        const update = latest(snapshot, pair);
        const responder = ownerName(snapshot, pair);
        const next = nextStep(pair, responder);
        return <li key={pair.id}>
          <div>
            <a href={'#' + pair.id}>{pair.service}</a>
            <small>{pair.location}</small>
            <span className={'badge ' + (pair.status === 'Awaiting ward verification' ? 'waiting' : '')}>{pair.status}</span>
          </div>
          <div>
            <span className="handoff-label">Assigned responder</span>
            <span className={pair.owner ? undefined : 'badge waiting'}>{responder}</span>
          </div>
          <div>
            <span className="handoff-label">Next action</span>
            <strong>{next.action}</strong>
            <small>Needed from {next.actor}</small>
          </div>
          <div>
            <span className="handoff-label">Latest update</span>
            {update ? <>
              <span className="handoff-note">{update.note}</span>
              <small>{update.actor} · <a href={'#' + pair.id + '/' + update.revision}>
                Recorded <time dateTime={update.recorded_at}>{formatTime(update.recorded_at)}</time>
              </a></small>
              {Number.isFinite(cutoff) && (timestampValue(update.recorded_at) > cutoff
                ? <span className="badge verified">Changed since</span>
                : <small>No change since</small>)}
            </> : 'No update recorded'}
          </div>
        </li>;
      })}</ul>}
  </section>;
}
