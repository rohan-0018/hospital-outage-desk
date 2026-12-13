import { latest, locations, ownerName, type Pair, type PairEvent, type Snapshot } from './records';
import { awaitsVerification, isOpen, nextStep, timestampValue } from './handoff-logic';

type Citation = { pair: Pair; event?: PairEvent; reason?: string };
export type Answer = {
  text: string;
  citations: Citation[];
  range?: { start: string; end: string };
  ambiguous?: boolean;
  sources?: boolean;
};

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const includes = (query: string, term: string) => (' ' + query + ' ').includes(' ' + normalize(term) + ' ');
export const evidenceQuestion = (question: string) =>
  /^(?:show (?:me )?(?:the )?)?(?:evidence|sources?)\b/.test(normalize(question));

export function locationReply(question: string) {
  const reply = normalize(question).replace(/^(at|in) /, '');
  return locations.find(place => normalize(place) === reply);
}

function sinceTime(question: string, drillStartedAt: string) {
  const value = question.match(/\bsince\s+(?:(\d{4})-(\d{2})-(\d{2})(?:\s+|T))?(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?[?!.\s]*$/i);
  if (!value) return;
  const [, year, month, day, hours, minutes, marker] = value;
  const clockHour = Number(hours);
  if (marker ? clockHour < 1 || clockHour > 12 : !minutes || clockHour > 23) return;
  const hour = marker ? clockHour % 12 + (marker.toLowerCase().startsWith('p') ? 12 : 0) : clockHour;
  const minute = Number(minutes ?? 0);
  const drillDay = new Date(drillStartedAt);
  const localYear = year ? Number(year) : drillDay.getFullYear();
  const localMonth = month ? Number(month) - 1 : drillDay.getMonth();
  const localDay = day ? Number(day) : drillDay.getDate();
  const date = new Date(localYear, localMonth, localDay, hour, minute);
  if (date.getHours() !== hour || date.getMinutes() !== minute ||
    date.getFullYear() !== localYear || date.getMonth() !== localMonth || date.getDate() !== localDay) return;
  return date;
}

export function answer(question: string, snapshot: Snapshot): Answer {
  const query = normalize(question);
  const contains = (term: string) => includes(query, term);
  const fullNames = snapshot.pairs.filter(pair => normalize(pair.service).includes(' ') && contains(pair.service));
  const places = locations.filter(place => contains(place) &&
    (contains('at ' + place) || contains('in ' + place) || !fullNames.some(pair => includes(normalize(pair.service), place))));
  const scoped = places.length ? snapshot.pairs.filter(pair => places.includes(pair.location)) : snapshot.pairs;
  const named = fullNames.filter(pair => scoped.includes(pair));
  const matches = () => named.length ? named : scoped.filter(pair =>
    normalize(pair.service).split(' ').some(word => word.length > 2 && contains(word) && !places.some(place => includes(normalize(place), word))));
  const result = (text: string, pairs: Pair[] = []): Answer => ({
    text, citations: pairs.map(pair => ({ pair, event: latest(snapshot, pair) })),
  });
  const clarify = (pairs: Pair[]): Answer => ({
    text: 'Which service location or incident do you mean?',
    citations: pairs.map(pair => ({ pair })), ambiguous: true,
  });

  if (/\bchanged since\b/.test(query)) {
    const start = sinceTime(question, snapshot.drill_started_at);
    if (!start) return result('Enter a local time such as 2 pm, 14:00, or YYYY-MM-DD 14:00.');
    const range = { start: start.toISOString(), end: snapshot.read_at };
    if (timestampValue(range.end) < start.getTime()) {
      return { ...result('The requested time is after the records were read. Choose an earlier cutoff.'), range };
    }
    const pairsById = new Map(scoped.map(pair => [pair.id, pair]));
    const citations = snapshot.events
      .filter(event => pairsById.has(event.pair_id) && timestampValue(event.recorded_at) > start.getTime() &&
        timestampValue(event.recorded_at) <= timestampValue(range.end))
      .sort((a, b) => timestampValue(b.recorded_at) - timestampValue(a.recorded_at))
      .map(event => ({ pair: pairsById.get(event.pair_id)!, event }));
    return {
      text: citations.length ? 'These updates were recorded in your view.' : 'No updates were recorded in your view during this range.',
      citations, range,
    };
  }

  if (/\b(no assigned responder|unassigned|without an assigned responder)\b/.test(query)) {
    const open = scoped.filter(pair => isOpen(pair) && !pair.owner);
    return result(open.length ? 'These unresolved services have no assigned responder.' :
      'No unresolved services in your view are unassigned.', open);
  }

  if (/\b(act next|next action|next actor|needs to act)\b/.test(query)) {
    const candidates = matches();
    if (candidates.length > 1) return clarify(candidates);
    if (!candidates.length) return result('I found no matching service record in your view. Which service and location do you mean?');
    const pair = candidates[0];
    const next = nextStep(pair, ownerName(snapshot, pair));
    return {
      ...result('Next action for the matching record.', [pair]),
      citations: [{ pair, event: latest(snapshot, pair), reason: [next.actor, next.action, next.why].filter(Boolean).join(' · ') }],
    };
  }

  if (/\b(owner|owns|assigned|responsible)\b/.test(query)) {
    const candidates = matches();
    if (candidates.length > 1) return clarify(candidates);
    if (!candidates.length) return result('The owner is unknown. I found no matching service record in your view.');
    return result('Assigned responder for the matching record.', candidates);
  }

  if (/\b(waiting|awaiting|pending|still need to verify)\b/.test(query) && /\b(verification|verify|check)\b/.test(query)) {
    if (!named.length && !/^(what|which|list|show|any)\b/.test(query)) {
      return result('The verification state is unknown. I found no matching service record in your view.');
    }
    const waiting = (named.length ? named : scoped).filter(awaitsVerification);
    return result(waiting.length ? 'These locations still need to verify the listed repairs.' :
      'No matching repairs in your view are recorded as awaiting ward verification.', waiting);
  }

  if (/\b(down|unresolved|open outages)\b/.test(query) && !named.length && /^(what|which|list|show|any)\b/.test(query)) {
    const open = scoped.filter(isOpen);
    return result(open.length ? 'These services are unresolved. Items awaiting ward verification have no confirmed local recovery.' :
      'No unresolved service records are visible to you.', open);
  }
  if (/\b(verify|verified|recovery|recovered|status|down|verification|confirmed)\b/.test(query)) {
    const candidates = matches();
    if (candidates.length > 1) return clarify(candidates);
    if (!candidates.length) return result('The current status is unknown. I found no matching service record in your view.');
    const pair = candidates[0];
    return result(pair.status === 'Verified' ? 'The ward recorded a passing local check.' :
      'Local recovery is unconfirmed. The recorded status is ' + pair.status + '.', candidates);
  }
  return result('I can answer questions about recent changes, open services, and who needs to act next. Try one of the examples.');
}
