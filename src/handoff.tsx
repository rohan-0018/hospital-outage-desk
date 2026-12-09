import { useState } from 'react';
import { formatTime, latest, ownerName, type Pair, type Snapshot } from './data';

function nextStep(pair: Pair, responder: string) {
  switch (pair.status) {
    case 'Awaiting ward verification':
      return { action: 'Check local recovery', actor: pair.location + ' staff' };
    case 'Assigned':
      return { action: 'Acknowledge assignment', actor: responder };
    case 'In progress':
      if (pair.owner) return { action: 'Continue repair and post an update', actor: responder };
  }
  return { action: 'Assign responder', actor: 'Coordinator' };
}

function initialCutoff() {
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  return new Date(hourAgo.getTime() - hourAgo.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

export function ShiftHandoff({ snapshot }: { snapshot: Snapshot }) {
  const [since, setSince] = useState(initialCutoff);
  const cutoff = Date.parse(since);
  const rows = snapshot.pairs.filter(pair => pair.status !== 'Verified')
    .sort((a, b) => Number(Boolean(a.owner)) - Number(Boolean(b.owner)));

  return <section className="panel list handoff" aria-labelledby="handoff-queue">
    <h2 id="handoff-queue">Unresolved services <span>{rows.length}</span></h2>
    <div className="handoff-controls">
      <label>Changed since
        <input type="datetime-local" step="1" value={since} onChange={event => setSince(event.target.value)} aria-describedby="handoff-time-help" />
      </label>
      <p id="handoff-time-help">Uses local time. All unresolved services stay visible, with unassigned services first.</p>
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
                <time dateTime={update.recorded_at}>{formatTime(update.recorded_at)}</time>
              </a></small>
              {Number.isFinite(cutoff) && (Date.parse(update.recorded_at) > cutoff
                ? <span className="badge verified">Changed since</span>
                : <small>No change since</small>)}
            </> : 'No update recorded'}
          </div>
        </li>;
      })}</ul>}
  </section>;
}
