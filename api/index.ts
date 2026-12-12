import postgres from 'postgres';
import { createApp } from '../server/app.ts';
import { postgresStore } from '../server/store.ts';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL for the Vercel deployment environment.');

const sql = postgres(url, { max: 2, idle_timeout: 20, connect_timeout: 10 });
export default createApp(postgresStore(sql));
