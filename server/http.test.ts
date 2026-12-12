import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { duplexPair } from 'node:stream';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from './app.ts';
import { openStore } from './store.ts';

test('HTTP routes parse input, handle storage failures and keep the schedule private', async t => {
  const store = await openStore(':memory:');
  const server = createServer(createApp(store));

  // Connect the real HTTP client and parser over streams. Each request has its own connection.
  async function send(path: string, body?: string) {
    const [client, peer] = duplexPair();
    server.emit('connection', peer);
    const req = request({ path, method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', connection: 'close' },
      createConnection: () => client });
    const reply = once(req, 'response');
    req.end(body);
    const [response] = await reply;
    let text = '';
    for await (const chunk of response) text += chunk;
    return { status: response.statusCode, headers: response.headers, text };
  }

  t.after(() => server.close());
  const path = '/api/courts/clay-01/slots';
  const initial = await send(path);
  assert.equal(initial.status, 200);
  assert.equal(initial.headers['cache-control'], 'no-store');
  const slots = JSON.parse(initial.text);
  assert.equal(slots.length, 12);
  assert.equal((await send('/api/courts/unknown/slots')).status, 404);
  for (const [body, status, code] of [
    ['{', 400, 'INVALID_JSON'],
    [JSON.stringify({ name: 'x'.repeat(4096) }), 413, 'REQUEST_TOO_LARGE']
  ] as const) {
    const reply = await send('/api/bookings', body);
    assert.equal(reply.status, status);
    assert.equal(JSON.parse(reply.text).code, code);
  }

  const input = JSON.stringify({ name: 'Player One', start: slots[0].start, courtId: 'clay-01' });
  const responses = await Promise.all([send('/api/bookings', input), send('/api/bookings', input)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
  assert.deepEqual(JSON.parse((await send(path)).text)[0], { start: slots[0].start, booked: true });

  const admin = '/api/admin/bookings';
  await store.reserve('old-reference', 'clay-01', '2020-01-01T01:30:00.000Z', 'Earlier Player');
  const register = await send(admin);
  assert.equal(register.status, 200);
  assert.equal(register.headers['cache-control'], 'no-store');
  const created = JSON.parse(responses.find(r => r.status === 201)!.text);
  assert.deepEqual(JSON.parse(register.text), [created, {
    id: 'old-reference', courtId: 'clay-01', start: '2020-01-01T01:30:00.000Z', name: 'Earlier Player'
  }]);

  await store.close();
  for (const reply of [await send(path), await send('/api/bookings', input)]) {
    assert.equal(reply.status, 500);
    assert.equal(JSON.parse(reply.text).code, 'SERVICE_ERROR');
  }
});
