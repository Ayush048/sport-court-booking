import postgres from 'postgres';
import { schema } from './schema.ts';

const insert = `INSERT INTO bookings (id, court_id, starts_at, player_name)
  VALUES ($1, $2, $3, $4) ON CONFLICT (court_id, starts_at) DO NOTHING RETURNING id`;
const list = 'SELECT starts_at FROM bookings WHERE court_id = $1 AND starts_at >= $2 AND starts_at < $3';

const allBookings = 'SELECT id, court_id AS "courtId", starts_at AS start, player_name AS name FROM bookings ORDER BY starts_at DESC, id';

export interface Booking {
  id: string;
  courtId: string;
  start: string;
  name: string;
}

export interface Store {
  bookings(): Promise<Booking[]>;
  reserve(id: string, court: string, start: string, name: string): Promise<boolean>;
  occupied(court: string, from: string, until: string): Promise<string[]>;
  close(): Promise<void>;
}

// Serverless instances start cold against a database that may never have been migrated,
// so every instance applies the idempotent schema once before its first query.
export function postgresStore(sql: ReturnType<typeof postgres>): Store {
  let ready: Promise<unknown> | undefined;
  const migrated = async () => {
    ready ??= sql.unsafe(schema).catch(error => { ready = undefined; throw error; });
    await ready;
  };
  return {
    async bookings() { await migrated(); return await sql.unsafe<Booking[]>(allBookings); },
    async reserve(...values) {
      await migrated();
      return (await sql.unsafe(insert, values)).length === 1;
    },
    async occupied(...values) {
      await migrated();
      return (await sql.unsafe(list, values)).map(row => String(row.starts_at));
    },
    async close() { await sql.end(); }
  };
}

export async function openStore(location: string, databaseUrl?: string): Promise<Store> {
  if (databaseUrl) return postgresStore(postgres(databaseUrl));
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(location);
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec(schema);
  const reserve = db.prepare(insert.replace(/\$\d+/g, '?'));
  const occupied = db.prepare(list.replace(/\$\d+/g, '?'));
  return {
    async bookings() {
      return db.prepare(allBookings).all().map(row => ({
        id: String(row.id), courtId: String(row.courtId), start: String(row.start), name: String(row.name)
      }));
    },
    async reserve(...values) { return Boolean(reserve.get(...values)); },
    async occupied(...values) { return occupied.all(...values).map(row => String(row.starts_at)); },
    async close() { db.close(); }
  };
}
