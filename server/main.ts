import express from 'express';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { openStore } from './store.ts';
import { createApp } from './app.ts';

mkdirSync('data', { recursive: true });
const store = await openStore('data/courts.sqlite', process.env.DATABASE_URL);
const app = createApp(store);
app.get('/admin', (_req, res) => res.redirect('/admin/bookings'));
const pages = ['/', '/book', '/admin/bookings'];
if (process.argv.includes('--production')) {
  app.use(express.static(resolve('dist')));
  app.get(pages, (_req, res) => res.sendFile(resolve('dist/index.html')));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ configLoader: 'native', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  app.get(pages, async (req, res) => {
    const html = await vite.transformIndexHtml(req.path, readFileSync('index.html', 'utf8'));
    res.type('html').send(html);
  });
  app.use(vite.middlewares);
}
const port = Number(process.env.PORT || 3000);
const server = app.listen(port, '127.0.0.1', () => console.log(`Courtside is running at http://localhost:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(async () => { await store.close(); process.exit(0); }));
}
