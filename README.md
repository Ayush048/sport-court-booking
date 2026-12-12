# Courtside

Reserve a one-hour tennis session on the Clay Court. The schedule opens for the next calendar day in India, from 7 AM to 7 PM. React renders availability, Express validates reservations, and a database constraint decides which player gets a contested slot.

The [MVP specification and task list](SPEC.md) covers the booking rules, API contract, acceptance criteria, and implementation order.

## Run locally

Use Node.js 22.18 or newer. From this folder, run:

```sh
npm ci
npm run dev
```

Open http://localhost:3000/book. The default database is SQLite at `data/courts.sqlite`. Frontend changes are rebuilt as you edit. Refresh your browser to see them.

## Player and admin views

| Route | Purpose |
| --- | --- |
| `/` and `/book` | Browse tomorrow’s schedule and reserve a court. |
| `/admin/bookings` | Open the booking register, search player names, session dates or references, and refresh all reservations. |
| `/admin` | Redirect to the booking register. |

Anyone with access to this learning app can view all player names and booking references in the register. The player schedule shows only start times and availability.

The theme control on both pages offers System, Light and Dark. System follows the device’s current appearance, including changes while the app is open. An explicit choice is saved in the browser. The UI uses local shadcn/ui components, Tailwind CSS, and a bundled tennis photograph. [shadcn/ui installation](https://ui.shadcn.com/docs/installation/manual) · [Court photograph](https://images.unsplash.com/photo-1554068865-24cecd4e34b8)

## Run with PostgreSQL

Start Docker and run these commands from this folder. Stop the existing app first if it is using port 3000.

```sh
docker compose up -d --wait db
DATABASE_URL=postgres://court:court@localhost:5433/court npm run dev
```

The app creates the table on startup. PostgreSQL stores reservations in its own Docker volume. The Compose credentials are for local development.

## Follow a booking through the stack

1. React calls `GET /api/courts/clay-01/slots` to render the venue schedule. See `src/BookingPage.tsx`.
2. The form sends the court ID, session start in UTC, and player name to `POST /api/bookings`. In `server/booking.ts`, the server validates the requested time against the venue schedule.
3. In `server/store.ts`, one SQL insert attempts to claim the session. The unique constraint in `server/schema.sql` covers the court ID and start time. This works because every session lasts one hour and starts on a predefined boundary.
4. A successful insert returns a reservation ID and HTTP 201. A competing insert returns no row, so the API responds with HTTP 409. React refreshes the schedule after the attempt.

## Try the race yourself

Open the app in two tabs. Select the same time in both before submitting either form. Enter a different player name in each tab, then reserve in each. One player gets a confirmation and the other sees the conflict. Refresh either tab to see the occupied session.

Run `npm test` for a repeatable version using two workers and separate SQLite connections. The suite also checks persistence, invalid requests, and the venue’s midnight rollover. Run `npm run build` to type-check the project and produce the frontend bundle. Use `npm start` to serve that bundle.

## Verify the release

Run `npm test` for booking and HTTP regression coverage. After `npm run build`, open [the browser recovery check](tests/browser-recovery.html) in a browser. It exercises the compiled booking form with a simulated lost reply in an isolated, narrow frame.

For the PostgreSQL race and API restart check, run:

```sh
docker compose up -d --wait db
npm run test:postgres
```

The test creates and removes a uniquely named database using the local Compose account. To use another test server, set `TEST_DATABASE_URL` to a maintenance database whose account can create databases. The [release verification table](SPEC.md#release-verification) includes the keyboard walkthrough and verification status.

## Deploy on Vercel with Neon

1. Import the repository using the Vite preset, build command `npm run build`, and output directory `dist`.
2. Connect a Neon database to the Vercel project with Production enabled. The function reads the pooled `DATABASE_URL` from the server environment.
3. Open the Neon SQL Editor on the connected production branch and database. Run [server/schema.sql](server/schema.sql) once to create the bookings table and its unique constraint. Run it on any separate preview database too.
4. Deploy the commit containing `api/index.ts` and `vercel.json`. Open `/api/courts/clay-01/slots` and check for a JSON array with twelve slots. Book with a demo name at `/book` and verify the reservation in `/admin/bookings`.
