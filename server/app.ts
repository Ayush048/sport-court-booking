import express, { type ErrorRequestHandler } from 'express';
import type { Store } from './store.ts';
import { book, courtId, schedule } from './booking.ts';

export function createApp(store: Store) {
  const app = express();
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use(express.json({ limit: '4kb' }));
  app.get('/api/courts/:id/slots', async (req, res) => {
    if (req.params.id !== courtId) { res.sendStatus(404); return; }
    res.json(await schedule(store));
  });
  app.get('/api/admin/bookings', async (_req, res) => {
    res.json(await store.bookings());
  });
  app.post('/api/bookings', async (req, res) => {
    const result = await book(store, req.body);
    res.status(result.status).json(result.body);
  });
  app.use('/api', (_req, res) => { res.sendStatus(404); });

  const handleApiError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) { next(error); return; }
    if (error.type === 'entity.parse.failed') {
      res.status(400).json({ code: 'INVALID_JSON', message: 'Send a valid JSON booking request.' });
      return;
    }
    if (error.type === 'entity.too.large') {
      res.status(413).json({ code: 'REQUEST_TOO_LARGE', message: 'The booking request is too large.' });
      return;
    }
    console.error('API request failed', error);
    res.status(500).json({ code: 'SERVICE_ERROR', message: 'Service unavailable. Please refresh the schedule.' });
  };
  app.use('/api', handleApiError);
  return app;
}
