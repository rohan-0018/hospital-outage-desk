import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  categories, formatTime, latest, localDemo, locations, ownerName, Rejected, request, watch,
  type Pair, type Snapshot,
} from './data';
import { Chat } from './chat';
import { EveningHandoff } from './evening-handoff';
import { ShiftHandoff } from './handoff';
import './style.css';

const initialUrl = new URL(location.href);
const inviteToken = initialUrl.searchParams.get('invite');
const savedDrill = initialUrl.searchParams.get('drill') || (!inviteToken && sessionStorage.getItem('desk-drill')) || '';
const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);

type Submit = (operation: string, args: Record<string, unknown>) => Promise<boolean>;

type ConnectionInfo = { live: boolean; lastSync: string };

function ConnectionStatus({ live, lastSync, announce = false }: ConnectionInfo & { announce?: boolean }) {
  return <div className="sync-status" role="group" aria-label="Connection and refresh">
    <span className={live ? 'connection online' : 'connection'} role={announce ? 'status' : undefined}>{live ? 'Connected' : 'Disconnected · data may be stale'}</span>
    <small>Last successful refresh {lastSync ? <time dateTime={lastSync}>{formatTime(lastSync)}</time> : 'pending'}</small>
  </div>;
}

function App() {
  const [drill, setDrill] = useState(savedDrill);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [live, setLive] = useState(false);
  const [lastSync, setLastSync] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [handoff, setHandoff] = useState(false);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState(location.hash.slice(1).split('/')[0]);
  const refreshRef = useRef<() => void>(() => {});
  const busy = useRef(false);
  const refreshFocus = useRef<{ control: Element; region: HTMLElement } | null>(null);
  const reportToggle = useRef<HTMLButtonElement>(null);
  const filterInput = useRef<HTMLInputElement>(null);

  function enter(id: string) {
    setSnapshot(undefined);
    setLive(false);
    setLastSync('');
    setSelected('');
    setReporting(false);
    setHandoff(false);
    setFilter('');
    setDrill(id);
    sessionStorage.setItem('desk-drill', id);
    history.replaceState(null, '', '?drill=' + id);
  }

  function closeReport() {
    setReporting(false);
    reportToggle.current?.focus();
  }

  async function start(operation = 'new_drill') {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setMessage('');
    try {
      enter(inviteToken && initialUrl.searchParams.has('invite')
        ? await request<string>('accept_invite', { token: inviteToken })
        : await request<string>(operation));
      initialUrl.searchParams.delete('invite');
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  useEffect(() => {
    const hash = () => setSelected(location.hash.slice(1).split('/')[0]);
    window.addEventListener('hashchange', hash);
    return () => window.removeEventListener('hashchange', hash);
  }, []);

  useEffect(() => {
    if (!drill) return;
    let active = true;
    let connected = false;
    let refreshing = false;
    let queued = false;
    let version = 0;
    async function refresh() {
      if (!active || !navigator.onLine) return;
      if (refreshing) {
        queued = true;
        return;
      }
      refreshing = true;
      const atStart = version;
      try {
        const result = await request<Snapshot>('snapshot', { drill });
        if (!active || atStart !== version) return;
        const control = document.activeElement;
        const region = control?.closest<HTMLElement>('[data-refresh-focus]');
        refreshFocus.current = control && region ? { control, region } : null;
        setSnapshot(result);
        setLastSync(new Date().toISOString());
        setLive(connected && navigator.onLine);
      } catch (error) {
        if (!active || atStart !== version) return;
        setLive(false);
        if (error instanceof Rejected && error.denied) {
          setSnapshot(undefined);
          setMessage(error.message);
        }
      } finally {
        refreshing = false;
        if (queued) {
          queued = false;
          void refresh();
        }
      }
    }
    refreshRef.current = () => {
      // A read started before the write settled cannot reconcile its result.
      version++;
      void refresh();
    };
    const stop = watch(drill, refresh, available => {
      connected = available;
      version++;
      if (available) void refresh();
      else setLive(false);
    });
    const offline = () => {
      version++;
      setLive(false);
    };
    window.addEventListener('offline', offline);
    window.addEventListener('online', refresh);
    void refresh();
    const retry = window.setInterval(() => {
      if (!localDemo) void refresh();
    }, 10000);
    return () => {
      active = false;
      stop();
      clearInterval(retry);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', refresh);
    };
  }, [drill]);

  useLayoutEffect(() => {
    const lost = refreshFocus.current;
    refreshFocus.current = null;
    if (!lost || document.activeElement !== document.body || lost.control.isConnected) return;
    const target = lost.region.isConnected
      ? lost.region.querySelector<HTMLElement>('[data-focus-fallback]') ?? lost.region
      : document.querySelector<HTMLElement>('main h1');
    target?.focus();
  }, [snapshot]);

  const submit: Submit = async (operation, args) => {
    if (busy.current) return false;
    if (!live || !navigator.onLine) {
      setMessage('Submission was not sent. Reconnect before retrying.');
      return false;
    }
    busy.current = true;
    setPending(true);
    setMessage('Submitting… confirmation pending.');
    try {
      await request(operation, { d: drill, ...args });
      setMessage('Submission confirmed.');
      return true;
    } catch (error) {
      setMessage(error instanceof Rejected
        ? 'Submission rejected. ' + error.message
        : 'Submission unconfirmed. Check incident history after reconnecting before retrying.');
      if (!(error instanceof Rejected)) setLive(false);
      return false;
    } finally {
      refreshRef.current();
      busy.current = false;
      setPending(false);
    }
  };

  const pair = snapshot?.pairs.find(item => item.id === selected);
  const role = snapshot?.member.role;
  const showHandoff = handoff && role === 'coordinator';
  useEffect(() => {
    const target = () => {
      const anchor = location.hash.slice(1);
      const element = document.getElementById(anchor);
      if (element) {
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'nearest' });
      }
    };
    target();
    window.addEventListener('hashchange', target);
    return () => window.removeEventListener('hashchange', target);
  }, [pair?.id]);
  const filtered = snapshot?.pairs.filter(item => {
    const incident = snapshot.incidents.find(parent => parent.id === item.incident_id);
    return [item.service, item.location, item.category, item.status, ownerName(snapshot, item), incident?.title]
      .join(' ').toLowerCase().includes(filter.trim().toLowerCase());
  }) ?? [];
  const open = filtered.filter(item => item.status !== 'Verified');
  const openTotal = snapshot?.pairs.filter(item => item.status !== 'Verified').length ?? 0;
  const filtering = Boolean(filter.trim());
  const verified = filtered.filter(item => item.status === 'Verified');
  return <>
    <header className="top" data-backend={localDemo ? 'demo' : 'supabase'}><div className="top-inner">
      <a className="brand" href={drill ? '?drill=' + drill : '/'}><span className="mark" aria-hidden="true">+</span><span>Outage Desk<small>Briar Lantern Hospital</small></span></a>
      {drill && <div className="identity">
        {snapshot && <span>{snapshot.member.label}</span>}
        <ConnectionStatus live={live} lastSync={lastSync} announce />
      </div>}
    </div></header>
    <main>
      {!drill ? <section className="welcome panel">
        <h1>{inviteToken ? 'Join the drill' : 'Hospital Outage Desk Coordination'}</h1>
        <p>{inviteToken ? 'Open the invited staff role for this fictional drill.' : 'Coordinate service outages and confirm recovery at each affected location.'}</p>
        <div className="button-row start-actions">
          <button className="primary" disabled={pending} onClick={() => start('start_seeded_drill')}>{inviteToken ? 'Accept invitation' : 'Start seeded drill'}</button>
          {!inviteToken && <>
            <button disabled={pending} onClick={() => start('start_evening_handoff')}>Evening shift handoff</button>
            <button disabled={pending} onClick={() => start()}>Start a drill</button>
          </>}
        </div>
      </section> : snapshot?.scenario === 'evening_handoff' ? <>
        <div className="page-head">
          <h1 tabIndex={-1}>Evening shift handoff</h1>
          <div className="button-row">
            <button disabled={pending} onClick={() => start('start_evening_handoff')}>New evening drill</button>
            <button disabled={pending} onClick={() => start('start_seeded_drill')}>Start seeded drill</button>
          </div>
        </div>
        {message && <p role="status" className="notice">{message}</p>}
        <EveningHandoff key={drill} snapshot={snapshot} live={live}>{source => {
          const record = source.pairs.find(item => item.id === selected);
          return <>
            {record && <Detail key={record.id} pair={record} snapshot={source} submit={submit} readOnly
              live={live} lastSync={lastSync} pending={pending} message="" />}
            {selected && !record && <p role="status">This record is unavailable to this viewer.</p>}
            <details className="panel list evening-verified">
              <summary>Verified recovery</summary>
              <PairList pairs={source.pairs.filter(item => item.status === 'Verified')} snapshot={source} empty="No verified recoveries in your view." />
            </details>
          </>;
        }}
        </EveningHandoff>
      </> : <>
        <div className="page-head">
          <div><h1 tabIndex={-1}>{showHandoff ? 'Shift handoff' : role === 'coordinator' ? 'Coordinator dashboard' : role === 'ward' ? 'Ward verification' : role === 'responder' ? 'Repair assignments' : 'Outage handoff'}</h1>
          </div>
          <div className="button-row">
            {(role === 'ward' || role === 'coordinator') && <button className="primary" ref={reportToggle} aria-expanded={reporting} aria-controls={reporting ? "outage-report" : undefined} aria-disabled={pending} onClick={() => {
              if (pending) return;
              if (reporting) closeReport();
              else { setMessage(''); setReporting(true); }
            }}>{reporting ? 'Close report form' : 'Report outage'}</button>}
            {role === 'coordinator' && <button disabled={pending} onClick={() => start('start_evening_handoff')}>Evening shift handoff</button>}
            <button disabled={pending} onClick={() => start()}>Start a new drill</button>
          </div>
        </div>
        {role === 'coordinator' && <nav className="button-row desk-views" aria-label="Coordinator views">
          <button aria-pressed={!showHandoff} onClick={() => setHandoff(false)}>Dashboard</button>
          <button aria-pressed={showHandoff} onClick={() => setHandoff(true)}>Shift handoff</button>
        </nav>}
        {!reporting && !pair && message && <p role="status" className="notice">{message}</p>}
        {snapshot && <>
          {reporting && <Report key={"report-" + drill} snapshot={snapshot} submit={submit} disabled={!live || pending} pending={pending} message={message} done={closeReport} />}
          {pair && <Detail key={pair.id} pair={pair} snapshot={snapshot} submit={submit}
            live={live} lastSync={lastSync} pending={pending} message={reporting ? '' : message} />}
          {selected && !pair && <p role="status">This record is unavailable to this viewer.</p>}
          {showHandoff ? <ShiftHandoff snapshot={snapshot} /> : <>
            <label className="filter">Filter services<input ref={filterInput} type="search" value={filter} onChange={event => setFilter(event.target.value)}
              placeholder="Service, location, status, or owner" /></label>
            <section className="panel list" data-refresh-focus><h2 tabIndex={-1} data-focus-fallback>Unresolved services <span>{openTotal}</span></h2>
              {filtering && <div className="filter-summary"><p>Showing {open.length} of {openTotal} unresolved services</p>
                <button onClick={() => { setFilter(''); filterInput.current?.focus(); }}>Clear filter</button></div>}
              <PairList pairs={open} snapshot={snapshot} empty={filtering && openTotal
                ? 'No unresolved services match this filter.' : 'No unresolved services in your view.'} />
            </section>
            <section className="panel list" data-refresh-focus><h2 tabIndex={-1} data-focus-fallback>Verified recovery <span>{verified.length}</span></h2>
              <PairList pairs={verified} snapshot={snapshot} empty="No verified recoveries in your view." />
            </section>
          </>}
          <Chat key={"chat-" + drill} drill={drill} live={live} current={snapshot} />
          {role === 'coordinator' && !showHandoff && <Invite key={"invite-" + drill} drill={drill} disabled={!live || pending} />}
        </>}
      </>}
      {!drill && message && <p className="notice" role="status">{message}</p>}
    </main>
  </>;
}

function PairList({ pairs, snapshot, empty }: { pairs: Pair[]; snapshot: Snapshot; empty: string }) {
  if (!pairs.length) return <p className="empty">{empty}</p>;
  return <ul className="pair-list">{pairs.map(pair => {
    const event = latest(snapshot, pair);
    return <li key={pair.id}>
      <div><a href={'#' + pair.id}>{pair.service}</a><small>{pair.location}</small></div>
      <div><span className={'badge ' + (pair.status === 'Verified' ? 'verified' : pair.status === 'Awaiting ward verification' ? 'waiting' : '')}>{pair.status}</span><small>{ownerName(snapshot, pair)}</small></div>
      <div>{event?.note ?? 'No update recorded'}{event && <small>Latest update <time dateTime={event.recorded_at}>{formatTime(event.recorded_at)}</time></small>}</div>
    </li>;
  })}</ul>;
}

function Report({ snapshot, submit, disabled, pending, message, done }: {
  snapshot: Snapshot; submit: Submit; disabled: boolean; pending: boolean; message: string; done: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const { parent, title, ...values } = Object.fromEntries(fields);
    if (await (parent ? submit('add_outage_pair', { ...values, parent }) : submit('report_outage', { ...values, title }))) done();
  }
  const [parent, setParent] = useState('');
  const incidentTitle = snapshot.incidents.find(incident => incident.id === parent)?.title;
  return <section className="panel form-panel" id="outage-report" aria-labelledby="outage-report-heading">
    <h2 id="outage-report-heading" ref={heading} tabIndex={-1}>Report an outage</h2>
    <form onSubmit={report}>
      <fieldset className="report-fields" disabled={pending}>
      {snapshot.member.role === 'coordinator' && snapshot.incidents.length > 0 && <label>Incident
        <select name="parent" aria-describedby={incidentTitle ? "selected-incident" : undefined} value={parent} onChange={event => setParent(event.target.value)}>
          <option value="">New incident</option>
          {snapshot.incidents.map(incident => <option key={incident.id} value={incident.id}>{incident.title}</option>)}
        </select>
      </label>}
      {incidentTitle && <small className="selected-incident" id="selected-incident">Adding to {incidentTitle}</small>}
      {!parent && <label>Incident title<input name="title" required maxLength={120} /></label>}
      <label>Service<input name="service" required maxLength={100} /></label>
      <label>Category<select name="category">{categories.map(category => <option key={category}>{category}</option>)}</select></label>
      <label>Location<select name="place">{(snapshot.member.location ? [snapshot.member.location] : locations).map(place => <option key={place}>{place}</option>)}</select></label>
      <label>Observed impact<textarea name="note" required maxLength={1000} /></label>
      <button className="primary" disabled={disabled}>Submit report</button>
      </fieldset>
      <div role="status" className={message ? 'notice' : undefined}>{message}</div>
    </form>
  </section>;
}

const actionNames: Record<string, string> = {
  assign: 'Assign responder', acknowledge: 'Acknowledge assignment', update: 'Post repair update',
  ready: 'Mark repair ready', pass: 'Confirm local recovery', fail: 'Record failed check', reopen: 'Reopen outage',
};
function Detail({ pair, snapshot, submit, live, lastSync, pending, message, readOnly = false }: ConnectionInfo & {
  pair: Pair; snapshot: Snapshot; submit: Submit; pending: boolean; message: string; readOnly?: boolean;
}) {
  const [draftBase, setDraftBase] = useState<Pair>();
  const noteField = useRef<HTMLTextAreaElement>(null);
  const [note, setNote] = useState('');
  const [assigned, setAssigned] = useState('');
  const disabled = !live || pending;
  const changed = draftBase && draftBase.revision !== pair.revision;
  const role = snapshot.member.role;
  const actions: string[] = [];
  if (role === 'coordinator' && pair.status !== 'Verified') actions.push('assign');
  if (role === 'responder' && pair.status === 'Assigned') actions.push('acknowledge');
  if (role === 'responder' && pair.status === 'In progress') actions.push('update', 'ready');
  if (role === 'ward' && pair.status === 'Awaiting ward verification') actions.push('pass', 'fail');
  if (role !== 'responder' && pair.status === 'Verified') actions.push('reopen');
  const otherOwners = snapshot.people.filter(person => person.user_id !== pair.owner);
  const incident = snapshot.incidents.find(item => item.id === pair.incident_id);
  const history = snapshot.events.filter(event => event.pair_id === pair.id);
  const responder = otherOwners.find(person => person.user_id === assigned)?.user_id
    ?? (assigned ? '' : otherOwners[0]?.user_id ?? '');

  function startDraft() {
    setDraftBase(base => base ?? pair);
  }

  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changed || disabled) return;
    const fields = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    const operation = fields.get('operation');
    if (typeof operation !== 'string' || !actions.includes(operation) ||
      (operation === 'assign' && !otherOwners.length)) return;
    const ok = await submit('change_pair', {
      item: pair.id, expected: draftBase?.revision ?? pair.revision, ...Object.fromEntries(fields),
    });
    if (ok) {
      setNote('');
      setAssigned('');
      setDraftBase(undefined);
    }
  }
  return <section className="panel form-panel" id={pair.id} tabIndex={-1} aria-label="Incident detail" data-refresh-focus>
    <div className="detail-head"><div><p>{incident?.title}</p><h2>{pair.service} · {pair.location}</h2></div><a href="#">Close detail</a></div>
    <ConnectionStatus live={live} lastSync={lastSync} />
    {message && <p className="notice">{message}</p>}
    <p><strong>{pair.status}</strong> · {ownerName(snapshot, pair)}</p>
    <p className="incident-pairs">Affected services in your view {snapshot.pairs.filter(item => item.incident_id === pair.incident_id)
      .map(item => <a key={item.id} href={'#' + item.id} aria-current={item.id === pair.id ? 'true' : undefined}>{item.service} · {item.location}</a>)}</p>
    <p className="visually-hidden" role="status">{changed ? 'Record updated. Review your draft before submitting.' : message}</p>
    {changed && <div className="draft-review">
      <p><strong>Record changed while you were editing.</strong> Review the updates before using your draft.</p>
      <p>Previous status: {draftBase.status}<br />Current status: {pair.status}</p>
      {draftBase.owner !== pair.owner && <p>Assigned responder changed from {ownerName(snapshot, draftBase)} to {ownerName(snapshot, pair)}.</p>}
      <ul>{history.filter(event => event.revision > draftBase.revision).map(event =>
        <li key={event.revision}><a href={'#' + pair.id + '/' + event.revision}>{event.status}</a> · {event.actor} · {event.note}</li>
      )}</ul>
      <button type="button" disabled={disabled} onClick={() => {
        setDraftBase(pair);
        noteField.current?.focus();
      }}>Use current record</button>
    </div>}
    {!readOnly && (actions.length > 0 || draftBase) && <form onSubmit={change}>
      {actions.includes('assign') && <label>Responder<select name="assigned" required value={responder} disabled={pending}
        onChange={event => { startDraft(); setAssigned(event.target.value); }}>
        {!responder && <option value="">Select a responder</option>}
        {otherOwners.map(person => <option key={person.user_id} value={person.user_id}>{person.label}</option>)}
      </select></label>}
      {actions.includes('assign') && !otherOwners.length && <p>Invite another responder to make an assignment.</p>}
      {!actions.length && <p>No actions are available for your role at the current status. You can still copy your draft.</p>}
      <label>{role === 'ward' ? 'Local check or reason' : 'Update note'}<textarea ref={noteField} name="note" required maxLength={1000}
        value={note} readOnly={pending || !actions.length} onChange={event => {
          startDraft();
          if (!assigned && actions.includes('assign')) setAssigned(responder);
          setNote(event.target.value);
        }} /></label>
      {actions.length > 0 && <div className="button-row">{actions.map(action =>
        <button className="primary" key={action} name="operation" value={action}
          aria-disabled={Boolean(disabled || changed || (action === 'assign' && !otherOwners.length))}>{actionNames[action]}</button>
      )}</div>}
    </form>}
    <h3>Service history</h3>
    <ol className="timeline">{history.map(event =>
      <li key={event.revision} id={pair.id + '/' + event.revision} tabIndex={-1}><strong>{event.status}</strong><p>{event.note}</p><small>{event.actor}{event.owner_label && ' · Owner: ' + event.owner_label} · Recorded <time dateTime={event.recorded_at}>{formatTime(event.recorded_at)}</time></small></li>
    )}</ol>
  </section>;
}

function Invite({ drill, disabled }: { drill: string; disabled: boolean }) {
  const [role, setRole] = useState('responder');
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLink('');
    setError('');
    setWorking(true);
    const form = new FormData(event.currentTarget);
    try {
      const token = await request<string>('make_invite', { d: drill, staff_role: role, place: form.get('place') });
      setLink(new URL('?invite=' + token, location.href).href);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setWorking(false);
    }
  }
  return <section className="panel form-panel"><h2>Invite drill staff</h2><form onSubmit={invite}>
    <label>Staff role<select value={role} onChange={event => setRole(event.target.value)}><option value="responder">Responder</option><option value="ward">Ward staff</option></select></label>
    {role === 'ward' && <label>Ward location<select name="place">{locations.map(place => <option key={place}>{place}</option>)}</select></label>}
    <button disabled={disabled || working}>Create invitation</button>
  </form>
    {link && <label>Single-use link for a separate browser<input readOnly value={link} onFocus={event => event.currentTarget.select()} /></label>}
    {error && <p role="status">{error}</p>}
  </section>;
}

createRoot(document.getElementById('root')!).render(<App />);
