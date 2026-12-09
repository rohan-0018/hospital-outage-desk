import type { Pair } from './records';

export const isOpen = (pair: Pair) => pair.status !== 'Verified';
export const awaitsVerification = (pair: Pair) => pair.status === 'Awaiting ward verification';

export function nextStep(pair: Pair, responder: string) {
  switch (pair.status) {
    case 'Verified':
      return { action: 'No action pending', actor: null, why: 'Local recovery is verified.' };
    case 'Awaiting ward verification':
      return { action: 'Check local recovery', actor: pair.location + ' staff', why: 'Repair is ready and the affected location still needs to verify recovery.' };
    case 'Assigned':
      return { action: 'Acknowledge assignment', actor: responder, why: 'The assignment is waiting for the responder to acknowledge it.' };
    case 'In progress':
      if (pair.owner) return {
        action: 'Continue repair and post an update', actor: responder,
        why: 'The record is in progress and the repair is not yet ready for a local check.',
      };
  }
  return { action: 'Assign responder', actor: 'Coordinator', why: 'The service has no assigned responder.' };
}

// PostgreSQL can return fractional seconds beyond the precision of Date.parse().
export function timestampValue(value: string) {
  const remainder = /\.\d{3}(\d+)/.exec(value)?.[1] ?? '0';
  return Date.parse(value) + Number('0.' + remainder);
}
