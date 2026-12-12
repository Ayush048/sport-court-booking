import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CalendarDays, Clock3, Layers, Users, TicketCheck, CircleCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { day, time } from '@/lib/venue';

type Receipt = { id: string; courtId: string; start: string; name: string };
type Slot = { start: string; booked: boolean };
async function getSlots(): Promise<Slot[]> {
  const response = await fetch('/api/courts/clay-01/slots');
  if (!response.ok) throw new Error('Schedule unavailable');
  return response.json();
}

export function BookingPage() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selected, select] = useState('');
  const [name, setName] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [nameError, setNameError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoadError(false);
    getSlots().then(rows => { if (active) { setSlots(rows); setLoadError(false); } })
      .catch(() => {
        if (active) { setSlots([]); select(''); setLoadError(true); }
      });
    return () => { active = false; };
  }, [attempt]);

  async function reserve(event: React.FormEvent) {
    event.preventDefault();
    if (!canBook || !name.trim() || busy) return;
    setBusy(true);
    setReceipt(null);
    setNameError('');
    setNotice('');
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courtId: 'clay-01', start: selected, name })
      });
      if (response.status >= 500) throw new Error('Booking outcome unavailable');
      const result = await response.json();
      if (response.ok || response.status === 409) {
        setSlots(rows => rows.map(s => s.start === selected ? { ...s, booked: true } : s));
        select('');
      }
      if (response.ok) {
        setReceipt(result);
      } else if (result.code === 'INVALID_NAME') {
        setNameError(result.message);
      } else {
        if (result.code === 'INVALID_SESSION') {
          select('');
          setSlots([]);
        }
        setNotice(result.message || 'Booking failed. Please try again.');
      }
    } catch {
      select('');
      setSlots([]);
      setNotice('Could not confirm your booking. Check the refreshed schedule before choosing another session.');
    } finally {
      retry(value => value + 1);
      setBusy(false);
    }
  }
  const available = slots.filter(s => !s.booked).length;
  const canBook = selected && slots.some(s => s.start === selected && !s.booked);
  return <>
    <section className="hero">
      <div className="hero-copy">
        <Badge className="court-badge" variant="outline">Outdoor tennis</Badge>
        <h1>The Clay Court</h1>
        <p>Book tomorrow’s session on Court 01.</p>
      </div>
    </section>
    <div className="facts">
      <span><Layers/>Clay surface</span><span><Users/>Singles &amp; doubles</span>
      <span><Clock3/>60-minute sessions</span>
    </div>
    <div className="layout">
      <section aria-labelledby="schedule"><p className="eyebrow"><CalendarDays/>Session schedule</p>
        <h2 id="schedule">{slots.length ? day(slots[0].start) : 'Available sessions'}</h2>
        <p className="sub">Court hours 7 AM – 7 PM · India Standard Time</p>
        {loadError && <Alert><AlertDescription>Couldn’t load the schedule. <Button variant="link" className="link" onClick={() => retry(n => n + 1)}>Retry</Button></AlertDescription></Alert>}
        {!loadError && !slots.length && <p role="status">Loading sessions…</p>}
        <div className="slots">{slots.map(s =>
          <Button variant="outline" key={s.start} className="slot" disabled={s.booked || busy}
            aria-pressed={selected === s.start} onClick={() => { select(s.start); setNotice(''); setReceipt(null); }}>
            <strong>{time(s.start)}</strong><small>{s.booked ? 'Booked' : selected === s.start ? 'Selected' : 'Available'}</small>
          </Button>)}</div>
        {slots.length > 0 && <p className="count" role="status">{available === 0
          ? 'All sessions are booked for this day.'
          : `${available} of ${slots.length} sessions available`}</p>}
      </section>
      <Card className="reservation"><CardContent><form onSubmit={reserve}><p className="eyebrow"><TicketCheck/>Your reservation</p>
        {receipt && <section className="receipt" role="status">
          <CircleCheck aria-hidden="true"/><h2>Booking confirmed</h2>
          <p>{receipt.name} · The Clay Court</p>
          <p>{day(receipt.start)} · {time(receipt.start)} IST</p>
          <p>Booking reference<br/><code>{receipt.id}</code></p>
        </section>}
        {!receipt && <h2>{canBook ? time(selected) : slots.length && !available ? 'Fully booked' : 'Select a session'}</h2>}
        {!receipt && slots.length > 0 && available > 0 && <p className="sub">{canBook ? day(selected) + ' · Court 01' : 'Choose an available time on the court.'}</p>}
        <Label htmlFor="player">Player name</Label>
        <Input id="player" autoComplete="name" required maxLength={80} placeholder="Enter your name"
          aria-invalid={Boolean(nameError)} aria-describedby={nameError ? 'name-error' : undefined}
          value={name} disabled={busy} onChange={e => { setName(e.target.value); setNameError(''); }} />
        {nameError && <p id="name-error" role="alert">{nameError}</p>}
        <Button className="confirm" disabled={!canBook || !name.trim() || busy}>{busy ? 'Reserving…' : 'Reserve court'} <ArrowUpRight/></Button>
        <div className="notice" role="status">{notice && <Alert role="status"><AlertDescription>{notice}</AlertDescription></Alert>}</div>
      </form></CardContent></Card>
    </div>
  </>;
}
