# Courtside booking MVP

## Product goal

A recreational tennis player can find a free hour on tomorrow’s schedule, reserve it under their name, and leave the page with a reference for the booking. Two players may see the same hour as available. Only one can receive a confirmation.

The portfolio demo follows one reservation from a React form through Express to a durable SQL write. The first release covers guest booking for one court. Player accounts, payments, cancellations, and multi-court search are possible later releases.

## Venue and booking rules

| Decision | Rule |
| --- | --- |
| Court | Clay Court, identified by `clay-01` |
| Schedule | The next calendar day in Asia/Kolkata. At venue midnight the bookable day advances. |
| Sessions | Twelve fixed one-hour sessions. The first starts at 07:00 IST and the last ends at 19:00 IST. |
| Player | A guest supplies a display name of 1–80 UTF-16 code units after trimming surrounding whitespace. |
| Availability | Public schedule responses contain only start time and occupancy. |
| Reservation | One row per court and session start. The server acknowledges success after the insert completes. |

## Player journey and acceptance criteria

| ID | Scenario | Observable result |
| --- | --- | --- |
| A1 | Open the schedule from a device in any time zone | The date and all twelve session times use the venue’s time zone. Occupied slots are disabled. |
| A2 | Select an available time and submit a valid name | The form disables submission while pending. The receipt shows the player, court, venue date, start time, and complete reservation reference. The slot becomes occupied. |
| A3 | Two players submit the same slot | Exactly one booking persists. The second player sees a conflict, keeps their name, and can choose another time. |
| A4 | Submit a blank or oversized name, unknown court, or invalid or expired session | The API rejects the request before writing. The form identifies the corrective action. An expired selection clears and the schedule reloads. |
| A5 | Fetching the schedule fails or the booking response is lost | The schedule offers retry on load failure. An uncertain submission explains that confirmation could not be obtained and refreshes availability without resubmitting. |
| A6 | Reopen the application after a reservation | The occupied slot remains visible. The player schedule lists only start times and occupancy. |

## HTTP contract

| Method and path | Request | Response |
| --- | --- | --- |
| GET /api/courts/:id/slots | Court identifier in path | 200 with an ordered array of `{ start, booked }`. Unknown court returns 404. |
| POST /api/bookings | JSON object with `courtId`, `start`, and `name` | 201 with `{ id, courtId, start, name }`. The ID is the booking reference. |

Start times use the exact UTC ISO string returned by the schedule. For example, 07:00 IST on 5 December 2026 is `2026-12-05T01:30:00.000Z`. Successful writes return the trimmed name. Adding the court ID to the receipt preserves the fields consumed by the starter UI.

Booking errors include a stable `code` and a player-facing `message`. Invalid names, courts and sessions use HTTP 400 with `INVALID_NAME`, `INVALID_COURT` or `INVALID_SESSION`. An occupied session uses HTTP 409 with `SLOT_TAKEN`. Invalid JSON uses HTTP 400 with `INVALID_JSON`. Service errors must allow a player to recover without an automatic repeat submission.

The API sets `Cache-Control: no-store` on schedule and booking responses. A JSON body over 4 KiB returns HTTP 413 with `REQUEST_TOO_LARGE`. A database failure returns HTTP 500 with `SERVICE_ERROR`.

## Recovery and accessibility

| Event | Player sees | Client action |
| --- | --- | --- |
| Schedule loading | Loading status | Fetch the schedule. |
| Schedule read fails | Load error and Retry button | Clear stale slots and selection. Retry sends one schedule request. |
| Last session is occupied | Fully booked day with all twelve slots disabled | Disable reservation submission. |
| Reservation is pending | Reserving status | Disable slot changes and repeat submission. |
| Two players select the same time | Conflict notice and available alternatives | Keep the player name, clear the selection, refresh the schedule. |
| Reply is lost or server returns 5xx | Unconfirmed booking notice | Clear the selection and fetch availability. Occupancy alone cannot identify the player who reserved the slot. |
| Booking succeeds | Receipt with complete reference | Mark the slot occupied, refresh availability and retain the receipt. |

The schedule and form use native keyboard-operable controls. Each slot exposes its time and state in text. The player name has a visible label, validation errors identify the input, and status messages announce booking outcomes. At a 375-pixel viewport, the schedule and reservation form stack vertically.

## Administrator register and appearance

Players book at `/book`. The original `/` route also opens the schedule. Staff open `/admin/bookings` directly or through the Admin navigation link. The short `/admin` path redirects there.

| Scenario | Acceptance criterion |
| --- | --- |
| Staff open the register | The register loads on arrival for anyone using the learning app. |
| Staff inspect bookings | `GET /api/admin/bookings` returns all saved reservations, including earlier dates, ordered by session start descending. Each row shows player, venue date, start time in IST, court and reference. |
| Staff search or refresh | Search filters the loaded rows. Refresh reads current bookings and keeps the search. |
| A visitor opens either page | System is the default. The selector also offers Light and Dark. Changes apply to navigation, forms, cards, feedback and tables. The saved preference survives navigation and reload. |
| Users navigate directly or on a phone | Both page URLs support fresh loads. The booking form stacks on narrow screens and the admin table scrolls within its card. |

## Storage and concurrency

React calls the Express API on the same origin. Express calculates the venue schedule and validates the submitted start on every write. PostgreSQL is the portfolio database. SQLite provides a local mode with the same table and uniqueness constraint.

The bookings table has a UUID string primary key, court identifier, canonical UTC start string, and player name. All fields are required. A unique constraint covers `(court_id, starts_at)`. The insert uses `ON CONFLICT DO NOTHING RETURNING id`. If it returns no row, Express sends 409. Reading the schedule before insertion cannot guarantee a slot because another player may submit between those operations.

## Implementation tasks

| Order | Backend | Frontend | Acceptance |
| --- | --- | --- | --- |
| Baseline, implemented | Generate tomorrow’s slots, persist reservations, enforce uniqueness | Show schedule, allow slot selection, submit player name | A1, A3, A6 |
| 1. Booking outcome | Return court ID on success and distinct codes for invalid input and conflicts. Cover the response contract with tests. | Show a receipt with the reference. Associate name errors with the input and refresh expired or contested selections. | A2, A3, A4 |
| 2. Failure recovery | Exercise the running HTTP routes with malformed requests and database failures | Exercise load, retry, fully booked, and uncertain submission states in a browser | A1, A5 |
| 3. Portfolio demo | Run the race against PostgreSQL and verify persistence after restarting the API | Run the two-tab demo with keyboard input and a narrow viewport | A2, A3, A6 |

For release, the TypeScript build and automated tests must pass. Run a real browser against the API and repeat the conflict case with PostgreSQL. Record the observed outcomes alongside the task status.

## Release verification

| Check | How to reproduce | Observed result |
| --- | --- | --- |
| Build | `npm run build` | TypeScript checks and the production build passed. |
| Domain and storage | `npm test` | Four booking tests passed with SQLite, including independent writers and reopening the database. |
| HTTP contract and recovery | `npm test` | A fifth test passed through Node’s HTTP parser and Express over paired streams. It covered malformed JSON, oversized input, unknown courts, simultaneous submissions, private schedule fields, and database failures on reads and writes. |
| Browser failure recovery | Build and open `tests/browser-recovery.html`. It serves the compiled UI in a 375-pixel frame with controlled responses. | Chrome passed the 375-pixel recovery fixture, including initial load failure, retry, lost reply after commit, failed refresh and fully booked recovery. One POST and four reads were observed. |
| Live player journey | Open two tabs at the app URL. Set a narrow viewport. Use Tab and Space to select the same free time in both. Enter distinct names and submit each form with Enter. Reload the losing tab. | Two Chrome pages at 375 pixels selected the same slot using Space and submitted using Enter. One receipt and one conflict appeared. The occupied slot remained disabled after reload. |
| PostgreSQL race and restart | Start the Compose database and run `npm run test:postgres`. | Passed against an isolated PostgreSQL 17 server. Two writes produced one 201 and one 409. The public schedule and admin register showed the winning booking after the API restarted. |

The PostgreSQL test uses a temporary database, two concurrent HTTP requests, and a fresh API listener and connection pool after the first listener shuts down. It checks for one 201, one 409, and one occupied session after restart. The test removes its temporary database on completion.
