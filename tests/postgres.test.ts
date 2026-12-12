import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import postgres from 'postgres';
import { createApp } from '../server/app.ts';
import { openStore } from '../server/store.ts';

test('two HTTP clients race on PostgreSQL and the booking survives an API restart', async t => {
  const url = new URL(process.env.TEST_DATABASE_URL || 'postgres://court:court@127.0.0.1:5433/postgres');
  const admin = postgres(url.href, { max: 1, connect_timeout: 4 });
  const database = 'courtside_test_' + randomUUID().replaceAll('-', '');
  try {
    await admin`CREATE DATABASE ${admin(database)}`;
  } catch (error) {
    await admin.end();
    throw error;
  }
  t.after(async () => {
    try { await admin`DROP DATABASE ${admin(database)}`; }
    finally { await admin.end(); }
  });
  url.pathname = '/' + database;

  async function startApi() {
    const store = await openStore(':memory:', url.href);
    const server = createApp(store).listen(0, '127.0.0.1');
    try { await once(server, 'listening'); }
    catch (error) { await store.close(); throw error; }
    return {
      base: 'http://127.0.0.1:' + (server.address() as AddressInfo).port,
      async stop() {
        await new Promise<void>(resolve => server.close(() => resolve()));
        await store.close();
      }
    };
  }

  const slots = '/api/courts/clay-01/slots';
  const api = await startApi();
  let start: string;
  try {
    const response = await fetch(api.base + slots);
    assert.equal(response.status, 200);
    start = (await response.json())[0].start;
    const replies = await Promise.all(['Asha', 'Dev'].map(name =>
      fetch(api.base + '/api/bookings', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ courtId: 'clay-01', start, name }) })));
    assert.deepEqual(replies.map(reply => reply.status).sort(), [201, 409]);
  } finally { await api.stop(); }

  const reopened = await startApi();
  try {
    const rows = await (await fetch(reopened.base + slots)).json();
    assert.deepEqual(rows.filter((row: {booked: boolean}) => row.booked), [{ start, booked: true }]);
    const register = await fetch(reopened.base + '/api/admin/bookings');
    assert.equal(register.status, 200);
    const bookings = await register.json();
    assert.equal(bookings.length, 1);
    assert.equal(bookings[0].start, start);
    assert.equal(bookings[0].courtId, 'clay-01');
    assert.ok(['Asha', 'Dev'].includes(bookings[0].name));
  } finally { await reopened.stop(); }
});
