# Encore · Event Ticket Booking System

[Repository](https://github.com/codingWithRakesh/Event_Ticket_Booking_System) · [Local setup](#local-setup) · [Deployment](#deployment) · [Screenshots](#screenshots) · [API](#api) · [Test report](#test-report) · [My AI Usage](#my-ai-usage)

Encore is a full-stack ticket booking application for general-admission events. Customers can search upcoming events, choose a quantity, track confirmation and cancel a booking before the event starts. Administrators can publish events, update capacity and review bookings.

The main engineering problem is selling the last few tickets when many people book at once. The API records each request, and a worker checks availability inside a PostgreSQL transaction. The [concurrency test](server/tests/concurrency/booking-concurrency.test.ts) exercises this with 100 customers competing for 10 tickets.

![Encore showing three upcoming events in Kolkata with dates, prices and a search field](docs/screenshots/discover.png)

## Local setup

Use Node.js 22.14 or later in the Node 22 series and npm. The frontend and backend run locally. The database and queue use managed services, so you can skip local PostgreSQL and Redis installations.

You need a [Neon](https://neon.com/) database, an [Upstash Redis](https://upstash.com/) database with TLS over TCP, and an SMTP account for verification and booking emails. To run just the offline unit tests, install the server dependencies and run `npm run test:unit` in `server`.

### 1. Install both applications

Start in the repository root. Each folder has its own lockfile.

```sh
npm --prefix server ci
npm --prefix client ci
```

### 2. Configure the client and server

Copy [client/.env.example](client/.env.example) to `client/.env` and [server/.env.example](server/.env.example) to `server/.env` if they do not already exist. Both files are ignored by Git. Keep credentials exclusively in the server file.

In the client file, `VITE_API_URL=http://localhost:5000/api` is the public Axios base URL, including `/api`. The local Vite server uses `CLIENT_PORT=3000`. The table below covers the server file.

| Variable | What to enter |
| --- | --- |
| `NODE_ENV`, `PORT`, `CLIENT_URL` | For local use, set `development`, `5000` and `http://localhost:3000` respectively. `CLIENT_URL` is the browser origin allowed by CORS. |
| `DATABASE_URL` | The pooled Neon PostgreSQL connection string including `sslmode=require`. The server verifies TLS and derives the direct host for migrations, seeding and isolated tests. |
| `REDIS_URL` | The Upstash TCP URL in the form `rediss://default:PASSWORD@HOST:PORT`. Use the database password and percent-encode special characters. BullMQ needs the TCP endpoint. |
| `JWT_SECRET`, `OTP_SECRET` | Two different random values of at least 32 characters each. Run the command below twice, once for each secret. |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Use the provider's SMTP host, login and SMTP credential. The default port is 2525 for Brevo and 587 for other providers. For implicit TLS set `SMTP_PORT=465` and `SMTP_SECURE=true`. |
| `EMAIL_FROM` | Use a verified sender address. If omitted, the server falls back to `SMTP_USER`. A Brevo relay login ending in `@smtp-brevo.com` cannot serve as the sender. |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used by the seed command. Choose an unused address and a password of at least 12 characters and at most 72 UTF-8 bytes. Remove these settings after seeding. |

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 3. Start the backend

In the first terminal, from the repository root, run the following commands. The build produces the scripts used by the connectivity check, migration and seed.

```sh
cd server
npm run build
npm run cloud:check
npm run mail:check
npm run migrate
npm run seed:admin
npm run dev
```

- `cloud:check` checks PostgreSQL and Redis and prints Redis resource counters. `mail:check` verifies the SMTP connection and login without sending a message.
- Drizzle applies the [versioned migrations](server/src/database/migrations). Seeding creates a verified administrator. Repeating the seed recognizes an existing admin and leaves their password unchanged.
- `npm run dev` starts the API, outbox dispatcher, booking worker and email worker in one terminal. Leave it running. [GET /](http://localhost:5000/) checks that the API responds.

### 4. Start the frontend

In a second terminal, from the repository root, run the following commands.

```sh
cd client
npm run dev
```

Open [localhost:3000](http://localhost:3000). Axios calls the API directly. If you change `CLIENT_PORT`, update `CLIENT_URL` on the server. If you change the API's `PORT`, update `VITE_API_URL` in the client. Restart the affected processes after editing environment files.

### 5. Try a booking on an empty database

1. Log in with the seeded administrator and select **New event**. Give it a future date, 10 tickets and a price of ₹799. The seed creates the administrator only.
2. Log out and select **Sign up** with another email address. Verify the six-digit code and log in. The code expires after five minutes. You can request a replacement after 60 seconds.
3. Open the event, choose two tickets and check the ₹1,598 total. Select **Book tickets**. Wait for **Confirmed** and check that eight tickets remain.
4. Open **My bookings → View booking → Cancel booking**. The booking stays in history as **Cancelled** and the available count returns to 10.

## Screenshots

These captures use the built React client, the Express API and isolated test accounts. The events were created for the walkthrough. The app displays INR and converts dates to the browser's time zone.

| Customer choosing two tickets | Administrator editing capacity |
| --- | --- |
| [![Two tickets at ₹799 each with a total of ₹1,598](docs/screenshots/book.png)](docs/screenshots/book.png) | [![Administrator editing the event date, venue, capacity and price](docs/screenshots/admin.png)](docs/screenshots/admin.png) |

| Confirmed booking on mobile | History after cancellation |
| --- | --- |
| <img src="docs/screenshots/confirmed.png" width="280" alt="Two confirmed tickets and the Cancel booking action"> | <img src="docs/screenshots/cancelled.png" width="280" alt="The same two tickets marked cancelled in My bookings"> |

## How booking works

| Component | Responsibility |
| --- | --- |
| [React and Vite](client/src/main.jsx) | React Router route objects, [role-based navigation](client/src/utils/auth.jsx), [Zustand session state](client/src/store.js) and [Axios requests](client/src/utils/api.js). The access token lives in session storage for the current tab. |
| [Express and TypeScript](server/src/app.ts) | REST endpoints, Zod validation, bcrypt password hashing, JWT verification and permission checks against the current account. |
| [PostgreSQL and Drizzle](server/src/database/schema.ts) | Users, event inventory, booking requests, confirmed or cancelled bookings, audit events and pending outbox work. |
| [BullMQ and ioredis](server/src/queues) | Independent booking and email queues share Redis with short-lived OTP data and rate counters. Queue names and key prefixes separate the data. |
| [Nodemailer](server/src/modules/email/email.service.ts) | Verification codes, request receipts, confirmations and cancellation emails. |

1. **Accept the request.** The [booking service](server/src/modules/bookings/booking.service.ts) commits the request and two outbox entries together. Each user has a unique idempotency key per intended purchase. Retrying the same purchase returns the existing request. Changing the event or quantity with the same key returns HTTP 409.
2. **Dispatch work.** The [outbox dispatcher](server/src/workers/outbox.worker.ts) reads committed rows, enqueues jobs with stable IDs and marks the rows processed. Workers can retry a failed job up to five total attempts with exponential backoff starting at two seconds.
3. **Allocate inventory.** The worker locks the request and event, checks the start time and inventory again and uses the current ticket price. The [repository](server/src/modules/bookings/booking.repository.ts) records the booking, total, audit event and notification in the same transaction as the inventory change. A replay of a completed or failed request cannot allocate more tickets.
4. **Cancel once.** The server locks the booking and event and checks permissions, status and start time before returning the tickets. Two simultaneous cancellations can restore inventory only once.

The client checks pending requests every three seconds for up to 20 automatic retries, then offers a manual status check. Email delivery runs separately. An email failure leaves a committed booking intact. A crash after SMTP acceptance but before recording delivery can cause a duplicate notification.

## Low-Level Design (LLD)

A **booking request** records an attempt to buy tickets. A **booking** records the tickets allocated to the customer. The two have separate IDs and lifecycles. For example, cancelling a confirmed booking changes the booking to `CANCELLED` while the original request stays `COMPLETED`.

### Modules and interfaces

| Component | Responsibility |
| --- | --- |
| [BookingPanel](client/src/components/BookingPanel.jsx) | Stores a generated idempotency key in session storage by user, event and quantity. After the API responds successfully, it clears the key and saves the request ID. |
| [BookingStatus](client/src/pages/Bookings.jsx) | Reads the request ID from the route. On completion, it opens the booking using `booking_id`. On failure, it displays `failure_reason`. |
| [Booking routes](server/src/modules/bookings/booking.routes.ts) and [controller](server/src/modules/bookings/booking.controller.ts) | Authenticate the caller, check the role and validate the input. The controller takes the user ID from `req.user` and validated fields from `res.locals`. |
| [Booking service](server/src/modules/bookings/booking.service.ts) | `submit()` accepts purchases, `processRequest()` allocates tickets, and `cancel()` restores them. Each operation defines its own transaction boundary. |
| [Booking repository](server/src/modules/bookings/booking.repository.ts) | Uses Drizzle to lock rows, update inventory, persist the booking and write audit and outbox records through the same transaction client. |
| [Event service](server/src/modules/events/event.service.ts) | `change()` locks the event before an admin changes capacity or cancels the event. It rejects a capacity below the number already sold. |

### PostgreSQL relationships

The diagram shows the foreign keys in the [Drizzle schema](server/src/database/schema.ts). The [migrations](server/src/database/migrations) also enforce the constraints below.

```mermaid
erDiagram
    users ||--o{ events : creates
    users ||--o{ booking_requests : submits
    events ||--o{ booking_requests : receives
    users ||--o{ bookings : owns
    events ||--o{ bookings : includes
    booking_requests |o--o| bookings : produces
    bookings ||--o{ booking_events : records
    booking_requests |o--o{ outbox : schedules
    booking_events |o--o| outbox : triggers
```

| Table | Rule enforced by PostgreSQL |
| --- | --- |
| `users` | Each email address is unique. `events.created_by`, `booking_requests.user_id` and `bookings.user_id` reference `users.id`. |
| `events` | Available tickets stay between zero and total capacity. The ticket price cannot be negative. |
| `booking_requests` | The pair `(user_id, idempotency_key)` is unique. Only a completed request has a booking ID, and only a failed request has a failure reason. |
| `bookings` | Quantity is a positive integer. The stored `total_amount` preserves the amount calculated at allocation even if the event price changes later. |
| `booking_events` | The unique pair `(booking_id, event_type)` permits at most one confirmation and one cancellation per booking. |
| `outbox` | Each row references either a request (`BOOK`, `RECEIVED`) or a booking event (`CONFIRMED`, `CANCELLED`). Unique keys prevent duplicate rows for the same source and action. |

### Booking sequence

This diagram follows a new purchase. If simultaneous submissions use the same key, the insert that encounters the unique constraint reads the existing request and checks that the event and quantity match.

```mermaid
sequenceDiagram
    participant UI as React client
    participant API as Express API
    participant DB as PostgreSQL
    participant D as Outbox dispatcher
    participant Q as BullMQ
    participant W as Booking worker

    UI->>API: POST /api/events/{id}/book with quantity and key
    API->>DB: Commit QUEUED request and BOOK and RECEIVED rows
    API-->>UI: 202 with bookingRequestId
    D->>DB: Lock a pending BOOK row, skipping locked rows
    D->>Q: Enqueue book job with request ID
    D->>DB: Set processed_at and commit
    Q->>W: Deliver request ID
    W->>DB: Change QUEUED to PROCESSING
    W->>DB: Begin transaction and lock request
    alt Request already completed or failed
        W->>DB: End transaction without changing inventory
    else Request is processing
        W->>DB: Lock event and check start time and availability
        alt Event unavailable or insufficient tickets
            W->>DB: Commit FAILED with failure_reason
        else Tickets available
            W->>DB: Deduct quantity and insert CONFIRMED booking
            W->>DB: Save audit and outbox rows, mark request COMPLETED and commit
        end
    end
    UI->>API: GET /api/bookings/requests/{requestId}
    API->>DB: Read request scoped to the signed-in user
    API-->>UI: Return status and any booking ID or failure reason
```

### Inventory and concurrency

All three operations below lock the same event row. If two customers each request the last ticket, the second worker waits for the first transaction to finish. If the first commits, the second sees zero available tickets and records a failed request.

| Operation | Lock order | Inventory change |
| --- | --- | --- |
| Allocate tickets | Request → event | Subtract `quantity` only if the event is active, has enough tickets and has not started according to the database clock. |
| Cancel a booking | Booking → event | Check the actor and `CONFIRMED` status, then restore the quantity and mark the booking `CANCELLED` together. A second cancellation returns 409. |
| Edit capacity | Event | Calculate `sold = total_tickets - available_tickets`, then set `available_tickets = new_total - sold`. |

### Background jobs and recovery

| Queue and job | Job ID | Worker behavior |
| --- | --- | --- |
| `booking` / `book` | Request ID | [Booking worker](server/src/modules/bookings/booking.worker.ts) passes the request ID to `processRequest()`. A retry can resume a request left in `PROCESSING`. |
| `email` / `notification` | Outbox ID | [Email service](server/src/modules/email/email.service.ts) locks the undelivered notice and records `delivered_at` after SMTP accepts the message. |
| `email` / `verify` | Random nonce | The email worker derives the OTP from the user ID and nonce, then checks the current digest in [Redis](server/src/modules/otp/otp.repository.ts). It skips expired or replaced codes. |

The [dispatcher](server/src/workers/outbox.worker.ts) wakes on a Redis signal and reads pending work from PostgreSQL. `processed_at` records when a job entered the queue. During a [recovery scan](server/src/database/outbox.repository.ts), the dispatcher clears that timestamp for jobs dispatched more than ten minutes ago if the request is still open or the notification is still undelivered. This makes those rows eligible for another dispatch.

## API

Use `http://localhost:5000` locally. Send JSON bodies with `Content-Type: application/json`. For protected calls, send `Authorization: Bearer <accessToken>`. Both roles log in through the same endpoint. The server checks the current role, verification status, active flag and token version on each protected request.

| Method and path | Access | Input or purpose |
| --- | --- | --- |
| `POST /api/auth/register` | Public | `name`, `email`, `password` (at least 8 characters, at most 72 UTF-8 bytes). Creates a customer. |
| `POST /api/auth/verify-email` | Public | `email` and a six-digit `otp` string |
| `POST /api/auth/resend-otp` | Public | `email` |
| `POST /api/auth/login` | Public | `email` and `password`. Returns `data.accessToken` and `data.user`. |
| `GET /api/users/me`, `PATCH /api/users/me` | Signed in | Read the profile or update `name`. |
| `GET /api/events`, `GET /api/events/search` | Public | Upcoming active events. `q` matches title or venue. `title` and `venue` can be combined. |
| `GET /api/events/:id` | Public | Upcoming event with current availability |
| `POST /api/events` | Admin | All fields in the example below |
| `PUT /api/events/:id` | Admin | One or more event fields. Set `total_tickets` to the new total capacity. Sold tickets are preserved. |
| `DELETE /api/events/:id` | Admin | Cancel a future event with no confirmed bookings. Its history is retained. |
| `POST /api/events/:id/book` | Customer | Positive integer `quantity` and an `Idempotency-Key` header |
| `GET /api/bookings/requests/:id` | Customer | Own request status, failure reason or booking ID |
| `GET /api/bookings/me` | Customer | Own bookings |
| `GET /api/bookings/:id` | Customer | Own booking details |
| `POST /api/bookings/:id/cancel` | Owner or admin | Cancel a confirmed booking before the event starts. |
| `GET /api/admin/bookings` | Admin | All bookings |

List endpoints accept `page` and `limit`, defaulting to page 1 and 20 results. The maximum page size is 100. Use an ISO 8601 date with a time zone for event creation. The API returns PostgreSQL decimal amounts as strings.

<details>
<summary>Example requests and booking status</summary>

Create a future event with the admin token.

```http
POST /api/events
Authorization: Bearer <admin-token>
Content-Type: application/json

{"title":"Indie Music Festival","description":"An evening of live music.","venue":"Eco Park, Kolkata","event_date":"2030-02-06T13:30:00Z","total_tickets":10,"ticket_price":799}
```

Use the returned `data.id` and a customer token. Keep the same key if a connection drops before you receive a response.

```http
POST /api/events/<event-id>/book
Authorization: Bearer <customer-token>
Idempotency-Key: 3c88bb86-12ea-48af-83df-0273170016aa
Content-Type: application/json

{"quantity":2}
```

HTTP 202 means the server accepted the request for processing. Inventory is allocated later.

```json
{
  "statusCode": 202,
  "success": true,
  "message": "Your booking request has been received",
  "data": {
    "bookingRequestId": "e4104d8c-5ce7-462c-9ec0-ba12c7f0c703",
    "status": "QUEUED"
  }
}
```

Poll `GET /api/bookings/requests/<bookingRequestId>` with the same customer token. `QUEUED` and `PROCESSING` are pending states. `COMPLETED` includes `booking_id`. `FAILED` includes `failure_reason`, for example insufficient tickets. Use the booking ID for cancellation.

Common responses include 400 for invalid input, 401 for invalid credentials, 403 for insufficient permission, 404 for inaccessible resources, 409 for conflicts, 429 for rate limits and 503 for a database pool timeout.

</details>

## Test report

[Vitest results by test case](docs/test-report.json) · [Unit tests](server/tests/unit) · [Integration tests](server/tests/integration) · [Concurrency test](server/tests/concurrency/booking-concurrency.test.ts)

**13 December 2026 · 29 passed, 0 failed, 0 skipped across 13 test files.** The full run took about nine minutes with the managed services.

| Suite | Passed | What it checks |
| --- | ---: | --- |
| Unit | 19 / 19 | Authentication, input validation, OTPs, connection settings, email errors and outbox scheduling |
| Integration | 9 / 9 | Registration and verification, live permissions, event management, booking ownership, duplicate requests, cancellation and SMTP notifications |
| Concurrency | 1 / 1 | 100 simultaneous customers, 10 tickets, four booking workers and a replay of all 100 jobs |

All 100 requests returned HTTP 202. After processing and replay, the database held **10 confirmed bookings, 90 requests rejected for insufficient inventory and 0 tickets remaining**. The test also counted exactly 10 confirmation audit records.

Run these commands in `server`. Integration and concurrency tests use the configured Neon and Upstash services. They create a temporary PostgreSQL schema and Redis key prefix for each suite and clean up afterwards. The database role must be able to create schemas. A local test SMTP receiver handles email. The suite needs no existing users or events and consumes cloud service quota.

```sh
npm run check
npm run test:unit
npm run test:integration
npm run test:concurrency
```

To run all server tests and regenerate the JSON report, use the command below from `server`. Vitest can include absolute paths in its output. The checked-in report uses repository-relative paths.

```sh
npm test -- --reporter=json --outputFile=../docs/test-report.json --silent
```

The client checks are `npm run lint` and `npm run build` in `client`. The screenshots above came from a separate Chrome walkthrough with isolated test data. It covered event discovery, booking two tickets, confirmation, cancellation, booking history and opening the admin editor.

## Running and troubleshooting the services

| Symptom | What to check |
| --- | --- |
| No events appear | Sign in as the seeded admin and create a future event. Past and cancelled events are hidden. |
| The OTP never arrives | Look for `OTP email queued` in the API logs and `Email sent successfully (SMTP accepted)` in the worker logs. SMTP acceptance does not guarantee inbox delivery. If a code expired while the worker was stopped, use **Resend code**. |
| SMTP returns 535 | Verify the login using `npm run mail:check`. For Gmail, use the full sender address and a [Google app password](https://support.google.com/accounts/answer/185833?hl=en) for that same account. |
| A request stays pending | Check that the outbox and booking workers are running and verify Redis connectivity. A missed wake-up can delay work until the next dispatch or the 20-minute fallback scan. |
| A database request times out | Each application process uses up to ten PostgreSQL connections and waits up to 60 seconds for a free connection. Check Neon connectivity and pool usage before retrying a booking with its original key. |

For independent processes, build in `server`, then run `npm start`, `npm run worker:outbox`, `npm run worker:booking` and `npm run worker:email` in separate terminals. Use `npm run dev:api` for the API alone in watch mode. Stop unused workers to conserve free-tier resources. Monitor Redis memory, connections and traffic with `npm run cloud:check` and the Upstash dashboard.

## Deployment

Deploy the same repository as two projects. Replace the example hostnames below with the actual domains from your dashboards.

| Platform | Root directory | Setting | Example value |
| --- | --- | --- | --- |
| Render | `server` | `CLIENT_URL` | `https://your-client.vercel.app` |
| Vercel | `client` | `VITE_API_URL` | `https://your-server.onrender.com/api` |

### Render web service

1. Create a [Docker web service](https://render.com/docs/docker) from the repository. Set the root directory to `server`, use [Dockerfile](server/Dockerfile) at `./Dockerfile`, and leave Docker Command blank. Use `/` as the HTTP health check path.
2. Set `NODE_ENV=production`, `CLIENT_URL`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `OTP_SECRET` and the [mail settings](#brevo-smtp-on-render) in Render. The image binds to `0.0.0.0` and respects [Render's PORT](https://render.com/docs/web-services#port-binding). Leave the local port and admin credentials out of the service settings.
3. Before accepting traffic, run `npm run build` and `npm run migrate` from `server` against the target database. For a new database, run `npm run seed:admin` once with the admin settings. Skip seeding if the admin already exists. The image includes the migrations but does not automatically modify the schema on startup.
4. Deploy and check `https://your-server.onrender.com/`. The [container launcher](server/src/container.ts) runs the API and all three workers. Overriding it with `npm start` would start only the API.

### Brevo SMTP on Render

[Render Free](https://render.com/docs/free) blocks outbound ports 25, 465 and 587. [Brevo supports port 2525](https://help.brevo.com/hc/en-us/articles/10905415650322-Which-SMTP-port-should-I-use-Port-587-465-or-2525). With `SMTP_SECURE=false`, Nodemailer requires a [STARTTLS upgrade](https://nodemailer.com/smtp) before authentication in production.

In Brevo, verify your sender and enable transactional email. Open **Settings → SMTP & API** and copy your [SMTP login and SMTP key](https://help.brevo.com/hc/en-us/articles/115000188150-Troubleshooting-Issues-with-Brevo-SMTP). Replace the example values below in **Render → Web Service → Environment**. Keep these values out of Vercel.

```dotenv
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=2525
SMTP_SECURE=false
SMTP_USER=<Brevo SMTP login>
SMTP_PASS=<Brevo SMTP key>
EMAIL_FROM=<verified sender email>
```

Save and redeploy. Check the worker logs for `SMTP connected and authenticated on port 2525`. Then request a fresh verification code and check the inbox. For a connection-only check, use `node dist/mail-check.js` inside the built container or `npm run mail:check` locally with the same settings. A 535 error means authentication failed. Use the SMTP key instead of an API key, Gmail app password or Brevo account password.

Free web services spin down after 15 minutes without incoming traffic. Background workers pause until the service wakes.

### Vercel frontend

1. Import the repository with the root directory set to `client`. [vercel.json](client/vercel.json) builds the Vite project, serves `dist` and [routes direct visits to React pages](https://vercel.com/docs/frameworks/frontend/vite) through `index.html`.
2. Set `VITE_API_URL` for the target environment before deploying. [Vite embeds public variables at build time](https://vite.dev/guide/env-and-mode), so redeploy after changing the URL. Never put server secrets in `VITE_*` variables.
3. Confirm Render's `CLIENT_URL` matches the deployed frontend origin, including HTTPS. If the assigned domain differs, update Render and redeploy the server. This configuration allows one frontend origin. Preview domains need their own matching backend configuration.
4. Refresh `/login` directly, check that events load, then verify registration email and a test booking. A successful health check alone does not verify the database, queues or SMTP.

The bundled [Unsplash](https://unsplash.com/) covers are chosen by title because events have no image field.

## Current scope

The following differences matter when comparing this version with the assessment.

- Events use a UUID and title. Separate unique event codes and categories are still missing. Search covers title and venue. Category, date-range and price-range filters remain open.
- Admins change capacity by editing **Total tickets**. For example, to add 50 seats to an event with 100 total seats, set the total to 150. There is no dedicated `POST /api/events/:id/add-seats` endpoint.
- Event browsing is public. Booking uses `quantity` and a required idempotency key. A request exceeding the remaining inventory fails during processing without reducing the available count.
- Both the booking owner and an administrator can cancel a confirmed booking before the event starts. The assessment specifies owner-only cancellation.
- The React interface uses plain CSS. Tailwind has not been added. Customers select quantities on the event detail page. Sold-out events show **Sold out**, and the server rechecks the start time before allocating tickets.
- The app tracks booking totals without processing payments or refunds.

## My AI Usage

I used **OpenAI Codex** while building and testing this project.

**Decisions I made.** I chose TypeScript with Node.js, Neon PostgreSQL and Upstash Redis so I could run the project without installing database servers locally. I asked for Drizzle ORM and a single database URL and Redis URL shared with the tests. For the frontend, I chose React, Axios, Zustand, route objects in `main.jsx`, reusable components and a dark interface. I ran the application and tests locally, reported failures with the terminal output and asked for clearer logs when I could not tell what had gone wrong.

**Where I used AI.** I delegated repetitive work such as scaffolding modules, wiring routes and forms, writing test fixtures and formatting documentation. Codex also contributed to the booking and email workers, the React screens, automated tests, debugging and fixes. I used it to run checks, capture the screenshots and prepare this README.

**What I learned.** Two failures changed how I checked the system. When I ran the 100-request test, I saw an HTTP 500 and a deadlock during cleanup. With Codex, I traced the first failure to requests waiting for a database connection. The deadlock happened because cleanup began while other requests were still running. The fix kept all 100 callers and waited for their requests to settle before teardown.

I also saw a successful registration without receiving an email. I asked for separate logs for queuing and sending. Those checks exposed a stopped worker and a rejected SMTP login. That experience taught me to verify each stage of an asynchronous operation. AI saved time reproducing the failures and writing tests, but a passing test with a local mail receiver could never tell me whether my real SMTP account was configured correctly.

The [Codex conversation](prompts/Codex.jsonl) contains the saved user and assistant chat records through the documentation work, with local paths redacted. The [original pasted project brief](prompts/Pasted%20text.txt) is included separately.
