# Event ticket booking API

An Express 5 and TypeScript backend for general-admission events. PostgreSQL owns accounts, inventory, request state, booking history and the outbox. Redis stores short-lived verification data, rate counters and BullMQ jobs. Four independently runnable processes handle HTTP, outbox dispatch, allocation and SMTP delivery.

## Neon and Upstash setup

Run commands from `server` with Node.js 22.14+ and npm. The API and workers connect directly to managed services over TCP. Use a host that supports long-running Node processes and outbound TLS connections.

1. Install with `npm ci`. Keep the lockfile with the application.
2. Copy `.env.example` to `.env` if needed. In the Neon Console choose **Connect**, select an existing database and enable pooling. Copy the URI into `DATABASE_URL`. Migrations, seeding and integration tests derive the direct endpoint from the same URL. [Neon pooling](https://neon.com/docs/connect/connection-pooling)
3. Copy the TLS connection URI from the Redis provider’s TCP connection details into `REDIS_URL`. Keep eviction disabled. [Upstash BullMQ integration](https://upstash.com/docs/redis/integrations/bullmq)
4. Fill in the application secrets, SMTP and admin settings below. All four processes must use the same environment, database and Redis instance.
5. Build, check connectivity, migrate and create the first administrator.

   ```sh
   npm run build
   npm run cloud:check
   npm run migrate
   npm run seed:admin
   ```

Drizzle ORM uses the typed tables in `src/database/schema.ts` and the node-postgres driver. Ship the full `src/database/migrations` directory, including `meta/_journal.json`, alongside `dist`. Drizzle applies migrations in journal order under a PostgreSQL advisory lock and tracks them in `drizzle.__drizzle_migrations`. The initial migrations accept existing tables and indexes. Keep schema changes and new journal entries together.

The seed reads `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Choose at least 12 characters and at most 72 UTF-8 bytes. Repeating the command recognizes the existing admin. A conflicting USER address stops the seed. Supply these variables only during seeding.

### Environment

| Settings | Values |
| --- | --- |
| `NODE_ENV`, `PORT`, `CLIENT_URL` | development, test or production, HTTP port (default 5000) and the browser origin allowed by CORS |
| `DATABASE_URL` | Neon URI such as `postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require`. The pg client verifies the certificate and hostname. Each application process can open up to 10 connections. Migrations and admin seeding use one direct connection. |
| `REDIS_URL` | Use `rediss://default:PASSWORD@HOST:PORT` with the provider’s TCP port and a percent-encoded password. TLS verification is automatic. |
| `JWT_SECRET`, `OTP_SECRET` | Separate random secrets of at least 32 characters. Generate each independently, for example with `openssl rand -hex 32`. |
| `JWT_EXPIRES_IN` | 1m through 60m, default 15m |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | SMTP host. Defaults to port 587 and STARTTLS. Set SMTP_SECURE to true for implicit TLS. |
| `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | SMTP login and password. The sender defaults to SMTP_USER. Set EMAIL_FROM for a different authorized sender or a non-email login. |

Startup validates the shared settings, including SMTP. Keep credentials in the ignored `.env` locally and an environment secret store in production.

**Gmail for development.** Enable two-step verification on an eligible Google account, generate an app password and use it as `SMTP_PASS`. Use your full Gmail address for `SMTP_USER` and `smtp.gmail.com` for `SMTP_HOST`. Some managed accounts restrict app passwords. [Google account instructions](https://support.google.com/accounts/answer/185833?hl=en) · [Google SMTP settings](https://support.google.com/a/answer/176600?hl=en)

### Free-tier usage

Run `npm run cloud:check` after building for a read-only PostgreSQL query, Redis PING and an on-demand INFO snapshot. It prints numeric memory, connection, command and network byte counters when available. Network counters are cumulative server totals. Check monthly usage and TCP connection trends in the Upstash Console, including during idle periods. [Upstash metrics](https://upstash.com/docs/redis/howto/metrics-and-charts)

Upstash lists 500,000 commands and 10 GB bandwidth per month on Free. Continuous workers consume commands even while idle. Check command usage against roughly 16,600 per day for a 30-day month, including application traffic, retries and tests. Stop development workers between sessions. When continuous workloads exceed this budget, consider Upstash Fixed or another managed Redis service supporting TCP, Lua, Pub/Sub and blocking sorted-set commands. Plan for provider interruptions and quota exhaustion. [Plan limits](https://upstash.com/pricing/redis) · [BullMQ usage guidance](https://upstash.com/docs/redis/integrations/bullmq)

Workers block for up to 60 seconds on an empty queue and wake on new work. Stalled-job scans run every two minutes. Each queue retains up to 200 completed jobs for one hour and 100 failed jobs for one day, with lazy cleanup as jobs finish. Successful OTP jobs are removed immediately. Booking and email queues, OTP records, rate limits and the outbox channel share the environment prefix and use distinct names.

The outbox worker subscribes to Redis wake-ups sent after PostgreSQL commits. It drains pending rows on startup, reconnect and notification, with a 20-minute fallback scan. A missed notification can delay work until the next scan. This allows Neon to suspend between bursts of activity. [Neon scale-to-zero](https://neon.com/docs/introduction/scale-to-zero)

### Start the services

For development, run `npm run dev` once. It starts the API and all three workers, with a prefix for each process in the same terminal. Stop any old API-only development session first. Stop the workers when finished to conserve Redis resources.

Use `npm run mail:check` to check the SMTP connection and login without sending a message. For Gmail, a 535 authentication failure means the login was rejected. Check that `SMTP_USER` is the full address for the account that generated the app password in `SMTP_PASS`. Keep the password in `.env`. The development email worker reloads when that file changes.

The API logs `OTP email queued` when Redis accepts the job. The email worker logs `Email sent successfully (SMTP accepted)` when the SMTP server accepts a recipient. Inbox placement depends on the receiving provider. A failed attempt logs its reason and may be retried. If the code expired while the worker was stopped, use **Resend code** on the verification page.

For separate processes, use one terminal or supervisor per service. Rebuild after changing compiled worker code.

| Process | Command |
| --- | --- |
| API only in watch mode | `npm run dev:api` |
| Compiled API | `npm start` |
| Outbox dispatcher | `npm run worker:outbox` |
| Booking processor | `npm run worker:booking` |
| Email sender | `npm run worker:email` |

When running services separately, choose one API mode and run all three workers. `GET /` returns a process health response. Send SIGTERM or SIGINT to drain active work and close connections. Allow at least 40 seconds before forcefully stopping a process.

## API

Send JSON requests up to 32 KiB. Use a Bearer token on protected endpoints. UUIDs identify resources. Times use ISO 8601 with Z or an explicit offset. Responses use UTC. PostgreSQL numeric prices and amounts are returned as decimal strings.

| Method and path | Access | Body or query |
| --- | --- | --- |
| POST /api/auth/register | Public | name, email, password |
| POST /api/auth/verify-email | Public | email, otp as a six-digit string |
| POST /api/auth/resend-otp | Public | email |
| POST /api/auth/login | Public | email, password |
| GET /api/users/me | Signed in | Current safe profile |
| PATCH /api/users/me | Signed in | name |
| GET /api/events | Public | page, limit, q, title, venue |
| GET /api/events/search | Public | Same filters, case-insensitive substring matching |
| GET /api/events/:id | Public | Upcoming active event |
| POST /api/events | ADMIN | All fields shown below |
| PUT /api/events/:id | ADMIN | One or more event fields |
| DELETE /api/events/:id | ADMIN | Soft cancellation, requires zero confirmed bookings |
| POST /api/events/:eventId/book | USER | quantity and required Idempotency-Key header |
| GET /api/bookings/requests/:requestId | USER | Own request, failure reason or booking ID |
| GET /api/bookings/me | USER | Own bookings, page and limit |
| GET /api/bookings/:bookingId | USER | Own booking |
| POST /api/bookings/:bookingId/cancel | Owner or ADMIN | Confirmed bookings before the start time |
| GET /api/admin/bookings | ADMIN | All bookings, page and limit |

Pagination starts at page 1 with 20 results by default and a maximum limit of 100. `q` matches either title or venue. Named filters apply together. Event capacity can change while preserving the sold count. Sold-out events remain visible with zero availability.

### Authentication

Register with a password of at least eight characters and at most 72 UTF-8 bytes. The public route rejects extra fields including role. All public registrations create unverified USER accounts. The email worker derives the code from a random challenge and a secret. Redis stores its HMAC for five minutes. Atomic scripts consume successful codes and invalidate them after five failed attempts. A new code replaces the previous one after a 60-second cooldown. If dispatch fails after account creation, use resend. Per-IP limits per minute are 10 registrations, 15 logins, 25 verifications and 5 resends. Direct client IPs are used. Configure trusted proxy hops for the actual deployment before using forwarded client IPs.

```http
POST /api/auth/register
Content-Type: application/json

{"name":"River","email":"river@example.org","password":"<your-password>"}
```

```http
POST /api/auth/verify-email
Content-Type: application/json

{"email":"river@example.org","otp":"<code-from-email>"}
```

```http
POST /api/auth/login
Content-Type: application/json

{"email":"river@example.org","password":"<your-password>"}
```

Read `data.accessToken` and `data.user` from login. Both account types use this endpoint. Send the token over HTTPS, keep it in memory, discard it on logout and sign in again on expiry. A copied token can be reused until expiry or revocation. Increment `users.token_version` to revoke all outstanding tokens for a user. Every protected request checks the active flag, verified status, token version and current database role.

### Example booking

```http
POST /api/events
Authorization: Bearer <admin-token>
Content-Type: application/json

{"title":"Tech Conference","description":"Developer conference","venue":"Kolkata","event_date":"2030-05-20T10:00:00Z","total_tickets":500,"ticket_price":499}
```

Use the returned `data.id` and a USER token. Generate a unique key per intended purchase and reuse it for network retries.

```http
POST /api/events/74f86b43-c2d7-410f-8423-acc3cacb6b3b/book
Authorization: Bearer <user-token>
Idempotency-Key: 3c88bb86-12ea-48af-83df-0273170016aa
Content-Type: application/json

{"quantity":2}
```

HTTP 202

```json
{
  "statusCode": 202,
  "success": true,
  "message": "Your booking request has been received",
  "data": {"bookingRequestId":"e4104d8c-5ce7-462c-9ec0-ba12c7f0c703","status":"QUEUED"}
}
```

Poll `GET /api/bookings/requests/e4104d8c-5ce7-462c-9ec0-ba12c7f0c703` with the same user's token. QUEUED and PROCESSING are pending states. COMPLETED includes `booking_id`. FAILED includes `failure_reason`, for example insufficient tickets. Use a fresh key for a new attempt. Reusing a key with a changed event or quantity returns HTTP 409.

```json
{"statusCode":409,"data":null,"message":"Idempotency key used for a different request","success":false,"errors":[]}
```

Validation errors return 400, authentication failures 401, denied permissions 403, inaccessible bookings 404, business conflicts 409, excessive bodies 413 and rate limits 429.

Requests can wait up to 60 seconds for a free PostgreSQL connection. If that wait expires, the API returns 503 and logs a pool timeout. When retrying a booking, reuse its original `Idempotency-Key`.

## Architecture and guarantees

- `src/config` validates settings and constructs database, Redis and mail clients. `src/middleware` applies validation, authentication, roles, limits and error handling. `src/utils` provides the shared async handler, response and error types.
- `src/modules` organizes auth, users, events, bookings, OTP and email. HTTP routes call thin controllers. Services coordinate business rules and transactions. Repositories own SQL and Redis operations.
- `src/database` holds migrations, the admin seed and outbox persistence. `src/queues` defines BullMQ producers, job settings and dispatch. `src/workers` contains the three process entry points.
- Acceptance commits a unique per-user request and two outbox rows for allocation and receipt. The dispatcher locks pending rows with SKIP LOCKED, uses stable job IDs and marks rows processed after enqueueing. Workers process in queue order subject to retries and parallelism. Network arrival order can differ.
- Each booking worker has concurrency one. Multiple workers are safe because a transaction locks the request and event, rechecks availability and start time, deducts inventory, uses the current event price, records the confirmed booking and completes the request. Audit and notification rows commit together. Replayed terminal requests exit without changing inventory.
- Cancellation locks the booking and event, verifies ownership or admin access, checks the confirmed state and start time, restores the quantity and records cancellation with its outbox row. The system tracks ticket amounts and performs no payment or refund transactions.
- Queue jobs get five attempts with exponential backoff starting at two seconds. Recovery scans requeue unfinished allocations and undelivered booking notices older than ten minutes. Monitor failed jobs, pending outbox age and PostgreSQL connectivity.
- The email worker uses escaped HTML and plain text. A locked outbox row, delivery timestamp and stable Message-ID suppress duplicate sends on concurrent jobs and normal retries. SMTP can accept a message just before a process crash prevents the delivery timestamp from committing. This narrow failure window permits duplicate delivery. Email failures leave committed bookings intact.

## Verification

Tests use the same `DATABASE_URL` and `REDIS_URL` as the application. Each integration and concurrency suite creates a temporary PostgreSQL schema and a random Redis prefix, then removes its test data. The database role needs permission to create schemas. Test traffic counts toward the same service quotas. The email test uses a loopback SMTP receiver with temporary credentials.

```sh
npm run check
npm run test:unit
npm run test:integration
npm run test:concurrency
npm test
```

`npm run check` type-checks source, configuration and tests. Unit tests need no external services. Integration tests use Supertest, PostgreSQL, Redis, BullMQ and local SMTP. The concurrency suite submits 100 simultaneous one-ticket requests for ten tickets, runs four independent worker instances, retries every completed BullMQ job and checks ten confirmed sales, 90 stock failures and zero remaining tickets. The database check constraint rejects negative inventory at every update. `npm test` runs all suites.
