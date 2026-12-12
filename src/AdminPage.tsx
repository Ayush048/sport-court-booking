import { useEffect, useState } from 'react';
import { ClipboardList, RefreshCw, Search } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { time, venueTime } from '@/lib/venue';
import type { Booking } from '../server/store';

const sessionDate = (start: string) => new Date(start).toLocaleDateString('en-GB', {
  ...venueTime, day: 'numeric', month: 'short', year: 'numeric'
});

export function AdminPage() {
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setBusy(true);
      setError('');
      try {
        const response = await fetch('/api/admin/bookings', { signal: controller.signal });
        if (!response.ok) throw new Error('Register unavailable');
        const bookings: Booking[] = await response.json();
        if (!controller.signal.aborted) setRows(bookings);
      } catch {
        if (!controller.signal.aborted) setError('Couldn’t load the register. Select Refresh to try again.');
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [revision]);
  const query = search.trim().toLowerCase();
  const visible = rows?.filter(row => [row.name, row.id, row.courtId, sessionDate(row.start)]
    .some(value => value.toLowerCase().includes(query)));

  return <section className="admin">
    <p className="eyebrow"><ClipboardList/>Court administration</p>
    <h1>Booking register</h1>
    <p className="sub">Player reservations across all session dates.</p>
    <Card className="register"><CardContent>
      <div className="register-heading"><div className="inline-flex items-center gap-3"><h2>All bookings</h2>
        {rows && <Badge variant="secondary">{rows.length}</Badge>}</div>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => setRevision(n => n + 1)}>
          <RefreshCw/>{busy ? 'Refreshing…' : 'Refresh'}</Button>
        </div>
      <div className="search"><Search/><Input aria-label="Search bookings" placeholder="Search player, date or reference" value={search} onChange={e => setSearch(e.target.value)}/></div>
      <Table aria-label="Booking register"><TableHeader><TableRow>{['Player','Session date','Start (IST)','Court','Booking reference'].map(label =>
        <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{visible?.map(row => <TableRow key={row.id}>
          <TableCell className="font-semibold">{row.name}</TableCell><TableCell>{sessionDate(row.start)}</TableCell>
          <TableCell>{time(row.start)}</TableCell><TableCell>{row.courtId === 'clay-01' ? 'Clay Court · 01' : row.courtId}</TableCell>
          <TableCell className="font-mono text-xs">{row.id}</TableCell></TableRow>)}</TableBody>
      </Table>
      {busy && rows === null && <p className="empty" role="status">Loading bookings…</p>}
      {rows && !visible?.length && <p className="empty" role="status">{rows.length ? 'No bookings match your search.' : 'No bookings yet.'}</p>}
    </CardContent></Card>
    {error && <Alert variant="destructive" className="mt-4"><AlertDescription>{error}</AlertDescription></Alert>}
  </section>;
}
