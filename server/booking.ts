import { randomUUID } from 'node:crypto';
import type { Store } from './store.ts';

export const courtId = 'clay-01';
export const zone = 'Asia/Kolkata';

// Open the schedule for the next calendar day at the venue, 07:00 through 19:00 IST.
export function sessionStarts(now = new Date()) {
  const tomorrow = new Date(now.getTime() + 86_400_000);
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(tomorrow);
  return Array.from({ length: 12 }, (_, index) =>
    new Date(`${date}T${String(index + 7).padStart(2, '0')}:00:00+05:30`).toISOString());
}

export async function schedule(store: Store) {
  const starts = sessionStarts();
  const end = new Date(Date.parse(starts.at(-1)!) + 3_600_000).toISOString();
  const booked = new Set(await store.occupied(courtId, starts[0], end));
  return starts.map(start => ({ start, booked: booked.has(start) }));
}

export async function book(store: Store, input: unknown) {
  const body = input as Record<string, unknown> | null;
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 80) {
    return { status: 400, body: { code: 'INVALID_NAME', message: 'Enter a player name of 1 to 80 characters.' } };
  }
  if (body?.courtId !== courtId) {
    return { status: 400, body: { code: 'INVALID_COURT', message: 'Choose the Clay Court to book a session.' } };
  }
  if (typeof body.start !== 'string' || !sessionStarts().includes(body.start)) {
    return { status: 400, body: { code: 'INVALID_SESSION', message: 'That session is outside the current schedule. Choose a new time.' } };
  }
  const id = randomUUID();
  if (!await store.reserve(id, courtId, body.start, name)) {
    return { status: 409, body: { code: 'SLOT_TAKEN', message: 'Another player booked that session. Choose a different time.' } };
  }
  return { status: 201, body: { id, courtId, start: body.start, name } };
}
