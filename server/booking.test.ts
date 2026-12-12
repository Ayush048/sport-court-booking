import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { book, courtId, schedule, sessionStarts } from './booking.ts';
import { openStore } from './store.ts';

if (!isMainThread) {
  const store = await openStore(workerData.file);
  parentPort!.postMessage('ready');
  parentPort!.once('message', async () => {
    const result = await book(store, workerData.input);
    await store.close();
    parentPort!.postMessage(result.status);
  });
} else {
  test('two players contest one slot and the winning reservation survives reopening', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'courtside-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const file = join(dir, 'court.sqlite');
    const start = sessionStarts()[0];
    const entrants = ['Asha', 'Dev'].map(name => new Worker(new URL(import.meta.url), {
      workerData: { file, input: { courtId, start, name } }
    }));
    t.after(() => Promise.all(entrants.map(worker => worker.terminate())));
    const nextMessage = (worker: Worker) => new Promise<unknown>((resolve, reject) => {
      worker.once('error', reject);
      worker.once('message', resolve);
    });
    await Promise.all(entrants.map(nextMessage));
    const results = Promise.all(entrants.map(nextMessage));
    entrants.forEach(worker => worker.postMessage('book'));
    assert.deepEqual((await results).sort(), [201, 409]);
    const reopened = await openStore(file);
    t.after(() => reopened.close());
    const slots = await schedule(reopened);
    assert.deepEqual(slots.filter(s => s.booked), [{ start, booked: true }]);
    assert.equal(slots.length, 12);
  });

  test('invalid requests leave the schedule available', async t => {
    const store = await openStore(':memory:');
    t.after(() => store.close());
    const valid = { name: 'Asha', courtId, start: sessionStarts()[0] };
    const cases = [
      { input: null, code: 'INVALID_NAME' },
      { input: { ...valid, name: '  ' }, code: 'INVALID_NAME' },
      { input: { ...valid, name: 'x'.repeat(81) }, code: 'INVALID_NAME' },
      { input: { ...valid, courtId: 'other' }, code: 'INVALID_COURT' },
      { input: { ...valid, start: '2000-01-01T01:30:00.000Z' }, code: 'INVALID_SESSION' }
    ];
    for (const { input, code } of cases) {
      const result = await book(store, input);
      assert.equal(result.status, 400);
      assert.equal(result.body.code, code);
    }
    assert.ok((await schedule(store)).every(s => !s.booked));
  });

  test('a successful booking returns a private receipt and a repeat returns a conflict', async t => {
    const store = await openStore(':memory:');
    t.after(() => store.close());
    const start = sessionStarts()[0];
    const input = { name: '  Asha  ', courtId, start };
    const result = await book(store, input);
    assert.equal(result.status, 201);
    assert.match(result.body.id!, /^[a-f0-9-]{36}$/);
    assert.deepEqual(result.body, { id: result.body.id, courtId, start, name: 'Asha' });
    const duplicate = await book(store, input);
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.code, 'SLOT_TAKEN');
    assert.deepEqual((await schedule(store))[0], { start, booked: true });
  });

  test('the venue calendar rolls over at midnight in India', () => {
    assert.equal(sessionStarts(new Date('2026-12-31T18:29:59Z'))[0], '2027-01-01T01:30:00.000Z');
    assert.equal(sessionStarts(new Date('2026-12-31T18:30:00Z'))[0], '2027-01-02T01:30:00.000Z');
  });
}
