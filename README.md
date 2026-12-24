# Bookwise

Bookwise is a multi-tenant booking, scheduling, and subscription-management SaaS for service businesses. Organizations manage their customers, services, bookings, and Bookwise subscription in an organization-scoped workspace.

## Features

### Authentication and organizations

- Email/password registration and sign-in with Better Auth.
- Forgot-password and reset-password flow.
- Organization onboarding and organization selection.
- Active-workspace switching for users who belong to multiple organizations.
- Authenticated application layout and sign-out.

Password-reset and invitation emails are simulated in development: their links are printed in the server terminal. Real email delivery is not configured.

### Booking management

- Booking list and calendar views.
- Create bookings with customer and service selection and client-side validation.
- View booking details and update the customer, start time, or status.
- Cancel eligible bookings; cancellation is a soft status change, not a physical deletion.
- Booking dates are displayed using the active organization's timezone.
- Loading, empty, and error states, toast feedback, and retry actions for recoverable request failures.
- Responsive booking experience for smaller screens.

### Booking API

The booking API supports:

- Creating bookings with an `Idempotency-Key` to protect against duplicate submissions.
- Listing bookings with pagination, scope, period, status, and date-range filters.
- Retrieving and updating an individual booking.
- Soft-cancelling a booking. Repeating a cancellation is safe.
- Retrieving and saving shared booking notes through `GET` and `PUT /api/bookings/[id]/notes`.
- Note updates require an `expectedVersion`; stale versions return HTTP `409 Conflict` rather than overwriting a newer note.
- Standardized JSON success and error responses.

All booking endpoints derive the active organization from the authenticated session, verify membership, and execute tenant queries within an organization-scoped transaction. PostgreSQL row-level security (RLS) provides an additional tenant boundary. Booking-note update events are published to the matching organization-and-booking Pusher presence channel only after the database transaction succeeds.

The Pusher channel authorization endpoint is `/api/pusher/auth`.

See [the booking API reference](docs/api.md) for endpoint details, request examples, and error responses.

### Subscription and billing

- Monthly Bookwise plans are presented on the pricing page: Basic ($19/month), Pro ($49/month), and Business ($99/month). The plan catalog is defined in USD; Stripe Adaptive Pricing may present the charge in the customer's local currency where supported.
- Organization owners select a paid plan and complete the Stripe checkout flow. A subscription is activated in Bookwise only after the corresponding verified Stripe webhook is processed; returning from checkout alone does not activate it.
- The billing overview at `/billing` displays subscription status and the three most recent invoices.
- Owners can change plans, replace the default payment method, schedule cancellation at the end of the current billing period, and resume a scheduled cancellation.
- Plan changes are applied immediately with Stripe proration where applicable.
- The dedicated `/billing/history` page displays invoices from current and previous subscriptions, including links to Stripe-hosted invoices and PDF copies when available.
- Stripe webhook signatures are verified. Processed Stripe event IDs are persisted so duplicate deliveries do not apply the same event more than once.
- Subscription and invoice state in the billing interface is updated from webhook-processed data.
- Billing management pages are restricted to organization owners.

### Real-time collaborative booking notes

- Each booking has one shared team-notes document, available from its booking details page at `/bookings/[id]/notes`.
- Pusher Channels presence channels are scoped to both the organization and booking. The server authorizes channel subscriptions against the authenticated user's organization membership and booking access.
- The notes page displays active viewers with initials avatars and a live viewer count.
- Typing indicators notify collaborators when another team member is editing the notes.
- Notes are automatically saved after a short editing debounce. The UI reports saving, saved, offline, and failed-save states, and also provides a manual **Save now** action.
- Optimistic concurrency uses a version number. A save succeeds only when the submitted `expectedVersion` matches the stored version; stale updates return a conflict and preserve the local draft until the user chooses to load the latest version.
- When network connectivity returns, the Pusher connection is restarted and the presence subscription is re-established. Offline drafts remain in the editor while reconnection is in progress.

### Organization settings and Redis caching

- Organization owners can configure settings at `/settings`, including the organization's time zone, currency, contact email, contact phone, and website URL.
- Settings are read through `GET /api/organization/settings` and updated through `PATCH /api/organization/settings`. Organization members can read settings when authorized; only owners can update them.
- The existing `GET /api/organization/time-zone` endpoint continues to provide the active organization's time zone for booking-calendar features.
- Organization settings use a tenant-specific Redis cache. Cache keys include the environment and organization ID so settings are not shared between organizations.
- The cache uses a five-minute TTL. PostgreSQL remains the source of truth; settings are committed to PostgreSQL before the corresponding Redis entry is invalidated.
- A generation token and an atomic Lua compare-and-set cache write prevent a request that started with an old cache generation from repopulating the cache after a newer invalidation.
- If Redis is unavailable or a cache operation fails, reads fall back to PostgreSQL and settings updates can still be saved to PostgreSQL. The settings page displays whether the Redis-backed path or database fallback is in use, along with save status.
- Settings pages and update operations are restricted to organization owners. API authorization is enforced independently of the navigation visibility.

### Error handling and health checks

- Custom branded 404 page for unavailable routes.
- Route-level error boundary with a retry action.
- Global error boundary for root-layout failures.
- `GET /api/health/live` confirms that the application process is responding.
- `GET /api/health/ready` checks database connectivity and reports Redis availability.
- Docker uses the readiness endpoint to monitor the web service.

## Tech stack

- Next.js 16 App Router
- React 19 and TypeScript
- Tailwind CSS v4
- Better Auth
- Prisma ORM 7 with `@prisma/adapter-pg`
- PostgreSQL 18
- Stripe for subscription payments, payment-method setup, and webhooks
- Pusher Channels (`pusher` server SDK and `pusher-js` client SDK) for real-time collaboration
- Redis 7 with `node-redis` for tenant-specific organization-settings caching
- Zod
- Sonner for toast notifications
- Docker Compose

## Architecture and tenant isolation

The database uses two PostgreSQL schemas:

- `auth`: Better Auth users, accounts, sessions, organizations, memberships, and invitations.
- `public`: organization settings and tenant-owned business and billing records, including services, resources, availability, customers, bookings, booking notes, idempotency records, billing accounts, subscriptions, invoices, and Stripe event records.

`auth.organization` is the tenant root. `auth.member` connects users to organizations and stores organization-scoped roles. Business tables carry `organization_id`; composite foreign keys keep related records within the same organization.

RLS is enabled and forced on tenant-owned business tables. The `bookwise_app` role is scoped by the transaction-local PostgreSQL setting `app.current_organization_id`. The application derives this value from a verified membership and sets it within the same transaction as tenant queries. Never trust an organization ID supplied only by the browser. `bookwise_migrator` is a separate migration role, not the normal runtime role.

### Authentication and membership ERD

```mermaid
erDiagram
    AUTH_USER {
        string id PK
        string name
        string email UK
    }
    AUTH_ACCOUNT {
        string id PK
        string user_id FK
        string provider_id
        string password
    }
    AUTH_SESSION {
        string id PK
        string user_id FK
        string token UK
        string active_organization_id
        timestamp expires_at
    }
    AUTH_ORGANIZATION {
        string id PK
        string name
        string slug UK
    }
    AUTH_MEMBER {
        string id PK
        string organization_id FK
        string user_id FK
        string role
    }
    AUTH_INVITATION {
        string id PK
        string organization_id FK
        string inviter_id FK
        string email
        string role
        string status
    }
    AUTH_VERIFICATION {
        string id PK
        string identifier
        string value
        timestamp expires_at
    }

    AUTH_USER ||--o{ AUTH_ACCOUNT : has
    AUTH_USER ||--o{ AUTH_SESSION : has
    AUTH_USER ||--o{ AUTH_MEMBER : joins
    AUTH_ORGANIZATION ||--o{ AUTH_MEMBER : includes
    AUTH_ORGANIZATION ||--o{ AUTH_INVITATION : receives
    AUTH_USER ||--o{ AUTH_INVITATION : invites
```

`AUTH_SESSION.active_organization_id` is shown as a scalar because the Prisma model does not declare a relation for it. `AUTH_VERIFICATION` is standalone for the same reason.

### Business and booking ERD

```mermaid
erDiagram
    AUTH_ORGANIZATION {
        string id PK
        string name
        string slug
    }
    ORGANIZATION_SETTINGS {
        string organization_id PK
        string time_zone
        string currency_code
        string contact_email
        string contact_phone
        string website_url
        timestamp created_at
        timestamp updated_at
    }
    SERVICE {
        string id PK
        string organization_id FK
        string name
        string slug
        int duration_minutes
        decimal price_amount
        string currency_code
    }
    SERVICE_RESOURCE_REQUIREMENT {
        string id PK
        string organization_id FK
        string service_id FK
        string resource_type
        int quantity
    }
    BOOKABLE_RESOURCE {
        string id PK
        string organization_id FK
        string name
        string type
    }
    SERVICE_RESOURCE {
        string organization_id PK
        string service_id PK
        string requirement_id PK
        string resource_id PK
        string resource_type
    }
    AVAILABILITY_RULE {
        string id PK
        string organization_id FK
        string resource_id FK
        int day_of_week
        int start_minute
        int end_minute
    }
    AVAILABILITY_OVERRIDE {
        string id PK
        string organization_id FK
        string resource_id FK
        timestamp starts_at
        timestamp ends_at
        boolean is_available
    }
    CUSTOMER {
        string id PK
        string organization_id FK
        string name
        string email
        string phone
    }
    BOOKING {
        string id PK
        string organization_id FK
        string customer_id FK
        string service_id FK
        string status
        timestamp starts_at
        timestamp ends_at
        decimal price_amount
    }
    BOOKING_RESOURCE {
        string organization_id PK
        string booking_id PK
        string resource_id PK
        string service_id FK
        string requirement_id FK
        timestamp reserved_starts_at
        timestamp reserved_ends_at
        timestamp released_at
    }
    BOOKING_NOTE {
        string organization_id PK
        string booking_id PK
        text content
        int version
        string updated_by_id FK
        timestamp updated_at
    }
    AUTH_USER {
        string id PK
        string name
    }

    AUTH_ORGANIZATION ||--o| ORGANIZATION_SETTINGS : configures
    AUTH_ORGANIZATION ||--o{ SERVICE : owns
    AUTH_ORGANIZATION ||--o{ BOOKABLE_RESOURCE : owns
    AUTH_ORGANIZATION ||--o{ CUSTOMER : owns
    AUTH_ORGANIZATION ||--o{ BOOKING : owns

    SERVICE ||--o{ SERVICE_RESOURCE_REQUIREMENT : defines
    SERVICE_RESOURCE_REQUIREMENT ||--o{ SERVICE_RESOURCE : requires
    BOOKABLE_RESOURCE ||--o{ SERVICE_RESOURCE : assigned_to

    BOOKABLE_RESOURCE ||--o{ AVAILABILITY_RULE : has
    BOOKABLE_RESOURCE ||--o{ AVAILABILITY_OVERRIDE : has

    CUSTOMER ||--o{ BOOKING : makes
    SERVICE ||--o{ BOOKING : booked_as
    BOOKING ||--o{ BOOKING_RESOURCE : allocates
    BOOKABLE_RESOURCE ||--o{ BOOKING_RESOURCE : reserved_for
    SERVICE_RESOURCE ||--o{ BOOKING_RESOURCE : validates
    BOOKING ||--o| BOOKING_NOTE : has_notes
    AUTH_USER ||--o{ BOOKING_NOTE : last_edited_by
```

These diagrams provide a readable overview. `prisma/schema.prisma` and the SQL migrations define the authoritative composite keys, constraints, and indexes.

### RLS tenant boundary

```mermaid
flowchart TD
    U[Authenticated user] --> M[Verify auth.member membership]
    M --> O[Derive organization from verified session and membership]
    O --> C[Set transaction-local app.current_organization_id]
    C --> R[bookwise_app query]
    R --> P{RLS organization_id matches context?}
    P -->|Yes| A[Allow tenant-scoped row access]
    P -->|No or missing context| D[Rows hidden or writes rejected]
    X[bookwise_migrator] --> Y[Separate migration role]
```

RLS complements membership authorization and composite foreign keys; it does not replace them.

### Organization settings cache

PostgreSQL is the source of truth for organization settings. Redis is an optional, disposable cache used to reduce repeated settings reads; it is not used as the system of record.

The settings cache uses the following key pattern:

```text
bookwise:<NODE_ENV>:org:<organization_id>:settings:v1
```

The settings read follows a cache-aside flow: the application checks Redis first, reads PostgreSQL on a cache miss, and populates Redis when the generation is still current. Each settings value has a 300-second (five-minute) TTL. A separate generation key is used to coordinate invalidation with cache population. When a settings update succeeds, the application commits the database transaction first, then atomically changes the generation token and deletes that organization's cached value. Cache population uses a Lua script that writes only if the generation has not changed since the database read began. This prevents an older in-flight cache miss from overwriting a newer cache generation. See the [Redis client patterns documentation](https://redis.io/docs/latest/develop/clients/patterns/) for related Redis client patterns.

Redis is optional at runtime. If `REDIS_URL` is not configured, the connection is unavailable, or a cache read/write/invalidation operation fails, the application uses PostgreSQL for the relevant operation. A successful database update is not rolled back because Redis invalidation failed. In that situation, a previously cached value may remain stale after Redis becomes available again until its remaining TTL expires (at most five minutes).

`cacheStatus: "redis"` indicates that the Redis-backed path was used successfully, either by reading a cached value or by populating the cache after a database read. `cacheStatus: "database-fallback"` indicates that the response came from PostgreSQL without a successful Redis cache operation.

## Local development

### Prerequisites

- Node.js 20.9 or newer
- npm
- Docker Desktop or Docker Engine with Docker Compose
- A Stripe account for test-mode credentials
- Stripe CLI for local webhook forwarding and testing
- A Pusher Channels app for real-time booking-note collaboration

### 1. Install dependencies

```powershell
npm install
```

### 2. Configure environment

Create a root `.env` file.

Set these variables using local credentials:

```env
# Docker Compose bootstrap database
POSTGRES_DB=bookwise
POSTGRES_USER=bookwise_bootstrap
POSTGRES_PASSWORD=replace-with-a-local-password
POSTGRES_PORT=5433

# Application runtime connection
DATABASE_URL=postgresql://bookwise_app:URL_ENCODED_PASSWORD@127.0.0.1:5433/bookwise

# Prisma CLI connections
MIGRATION_DATABASE_URL=postgresql://bookwise_migrator:URL_ENCODED_PASSWORD@127.0.0.1:5433/bookwise
SHADOW_DATABASE_URL=postgresql://bookwise_migrator:URL_ENCODED_PASSWORD@127.0.0.1:5433/bookwise_shadow

# Better Auth
BETTER_AUTH_SECRET=replace-with-at-least-32-random-characters
BETTER_AUTH_URL=http://localhost:3000

# Seed script
SEED_DATABASE_URL=postgresql://bookwise_migrator:URL_ENCODED_PASSWORD@127.0.0.1:5433/bookwise_migration_test
SEED_DEFAULT_PASSWORD=replace-with-a-strong-local-demo-password

# Database integration tests
INTEGRATION_TEST_DATABASE_URL=postgresql://bookwise_app:URL_ENCODED_PASSWORD@127.0.0.1:5433/bookwise_integration_test
INTEGRATION_TEST_MIGRATOR_DATABASE_URL=postgresql://bookwise_migrator:URL_ENCODED_PASSWORD@127.0.0.1:5433/bookwise_integration_test

# Redis organization-settings cache
REDIS_PORT=6379
REDIS_URL=redis://127.0.0.1:6379

# Pusher Channels
NEXT_PUBLIC_PUSHER_KEY=replace-with-pusher-app-key
NEXT_PUBLIC_PUSHER_CLUSTER=ap2
PUSHER_APP_ID=replace-with-pusher-app-id
PUSHER_SECRET=replace-with-pusher-app-secret

# Stripe
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_replace_me
STRIPE_SECRET_KEY=sk_test_replace_me
STRIPE_WEBHOOK_SECRET=whsec_replace_me
STRIPE_PRICE_BASIC=price_replace_me
STRIPE_PRICE_PRO=price_replace_me
STRIPE_PRICE_BUSINESS=price_replace_me
```

URL-encode special characters in database usernames and passwords. Generate a unique Better Auth secret; in PowerShell:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

### 3. Start PostgreSQL and Redis

For local development with `npm run dev`, start only the database and cache services:

```powershell
docker compose up -d postgres redis
docker compose ps
```

`compose.yaml` defines PostgreSQL 18.7 and Redis 7.4. PostgreSQL is published on `127.0.0.1`, persists data in a Docker volume, and includes a readiness health check. Redis is published on `127.0.0.1` and has a `redis-cli ping` health check. Redis is used as a disposable cache and is not an authoritative store for application data.

Verify Redis responds:

```powershell
docker compose exec redis redis-cli ping
```

The expected response is `PONG`. The application can also run without Redis: omit `REDIS_URL` to use the PostgreSQL fallback for settings reads and writes.

**Database provisioning:** Compose creates only the bootstrap database and bootstrap user. The `bookwise_app` and `bookwise_migrator` roles, plus the `bookwise_shadow`, `bookwise_migration_test`, and `bookwise_integration_test` databases, must also be provisioned with the intended grants and ownership. The current Compose file does not create them automatically. The integration-test database must have the booking-note and billing migrations applied before running the current integration suite.

### 4. Generate Prisma Client and apply migrations

```powershell
npx prisma validate
npx prisma generate
npx prisma migrate deploy
```

Before running migrations, verify that `MIGRATION_DATABASE_URL` points to the intended local database. Do not run local migrations against production or shared data unintentionally.

To apply migrations to the separate integration-test database, temporarily point `MIGRATION_DATABASE_URL` at `INTEGRATION_TEST_MIGRATOR_DATABASE_URL` (the loader and Prisma configuration must both target `bookwise_integration_test`). For example, in PowerShell:

```powershell
$originalMigrationUrl = $env:MIGRATION_DATABASE_URL
try {
    $env:MIGRATION_DATABASE_URL = (
        node --input-type=module -e "import 'dotenv/config'; process.stdout.write(process.env.INTEGRATION_TEST_MIGRATOR_DATABASE_URL ?? '')"
    ).Trim()

    if (-not $env:MIGRATION_DATABASE_URL) {
        throw "Integration migrator database URL is missing."
    }

    npx prisma migrate deploy
}
finally {
    if ($null -ne $originalMigrationUrl) {
        $env:MIGRATION_DATABASE_URL = $originalMigrationUrl
    }
    else {
        Remove-Item Env:MIGRATION_DATABASE_URL -ErrorAction SilentlyContinue
    }
}
```

Check the target database before deployment. This command applies the existing migrations; it does not create a new migration.

### 5. Seed data

The Prisma 7 seed command is configured in `prisma7.config.ts` to seed the development database:

```powershell
npx prisma db seed
```

To seed the separate regression-test database:

```powershell
npx tsx .\prisma\seed.ts test
```

The seed script requires `SEED_DEFAULT_PASSWORD`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`. It has strict target checks:

- `development` uses `MIGRATION_DATABASE_URL` and only accepts `bookwise`.
- `test` uses `SEED_DATABASE_URL` and only accepts `bookwise_migration_test`.

Both targets must use `bookwise_migrator` on `127.0.0.1:5433`. The script is repeatable and preserves unrelated existing records.

Demo owner accounts (both use `SEED_DEFAULT_PASSWORD`):

- `owner@harbor-dental.test` — Harbor Dental Studio
- `owner@northstar-wellness.test` — Northstar Wellness Center

Each demo organization is seeded with settings, two services, two staff resources, resource assignments, weekday availability, and two customers.

### 6. Run the application

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 7. Configure Stripe webhooks for local development

Use Stripe test mode and the Stripe CLI to forward Stripe events to the local webhook handler.

1. Authenticate the Stripe CLI once, if you have not already:

   ```powershell
   stripe login
   ```

2. Start the Next.js development server in one terminal:

   ```powershell
   npm run dev
   ```

3. In a second terminal, start the Stripe webhook listener:

   ```powershell
   stripe listen `
     --events "customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,customer.subscription.pending_update_applied,customer.subscription.pending_update_expired,invoice.created,invoice.finalized,invoice.paid,invoice.payment_failed,invoice.voided,invoice.marked_uncollectible,setup_intent.succeeded" `
     --forward-to localhost:3000/api/webhooks/stripe
   ```

4. When the listener starts, the Stripe CLI prints a webhook signing secret beginning with `whsec_`. Copy that value into the root `.env` file:

   ```env
   STRIPE_WEBHOOK_SECRET=whsec_replace_with_the_secret_printed_by_stripe_listen
   ```

   Keep the other Stripe environment variables configured with your test-mode secret key, publishable key, and the Basic, Pro, and Business test Price IDs. Restart `npm run dev` after changing `.env` so the application loads the webhook signing secret.

5. Keep the Stripe CLI listener running in the second terminal while testing checkout, subscription changes, invoice events, and payment-method updates. Stop it with `Ctrl+C` when you finish local testing.

The listener forwards the selected events to `http://localhost:3000/api/webhooks/stripe`.

### 8. Configure Pusher Channels for collaborative notes

1. Create or open a Pusher Channels app and copy its app ID, key, secret, and cluster into the Pusher variables in `.env`.
2. Keep `NEXT_PUBLIC_PUSHER_KEY` and `NEXT_PUBLIC_PUSHER_CLUSTER` aligned with the same Pusher app used by the server credentials.
3. Enable **Client Events** in the Pusher app settings. The collaborative notes UI uses client events on its presence channel for typing indicators.
4. Restart the Next.js development server after changing the Pusher environment variables.

The Pusher secret is server-only and must never be exposed through a `NEXT_PUBLIC_` variable or committed to source control. Presence-channel authorization is performed by `/api/pusher/auth` after the server verifies the user's access to the organization and booking.

## Full-stack Docker deployment

Bookwise also supports a production-oriented Docker Compose deployment containing the Next.js application, PostgreSQL, Redis, and a dedicated Prisma migration runner.

The Docker setup uses:

- A multi-stage Dockerfile with separate dependency, builder, migration, and runtime stages.
- Next.js standalone output to keep the production runtime image focused on the files required to run the application.
- A non-root user for the Next.js runtime container.
- OpenSSL installed in the Debian-based Node.js image for Prisma compatibility.
- A dedicated migration service that runs `prisma migrate deploy` before the web service starts.
- PostgreSQL and web-service health checks.
- A persistent PostgreSQL Docker volume.
- Separate runtime connection configuration for the application and migration services.

### Docker environment configuration

The root `.env` file supplies Compose variables, including PostgreSQL bootstrap credentials and port, Better Auth settings, Stripe credentials and Price IDs, public Stripe and Pusher keys, and Pusher server credentials.

Two additional local-only environment files configure service-to-service database and cache connections.

`.env.docker.app`:

```env
DATABASE_URL=postgresql://bookwise_app:URL_ENCODED_PASSWORD@postgres:5432/bookwise
REDIS_URL=redis://redis:6379
```

`.env.docker.migrate`:

```env
MIGRATION_DATABASE_URL=postgresql://bookwise_migrator:URL_ENCODED_PASSWORD@postgres:5432/bookwise
SHADOW_DATABASE_URL=postgresql://bookwise_migrator:URL_ENCODED_PASSWORD@postgres:5432/bookwise_shadow
```

Use the actual local database role passwords and URL-encode special characters. These files contain credentials and must not be committed to source control. They are excluded through `.gitignore` and `.dockerignore`.

The required database roles, databases, grants, and permissions must be provisioned before starting the full stack. The PostgreSQL volume must contain the intended database setup; Compose does not automatically create the application and migration roles or the shadow and test databases.

### Build and start

After configuring the environment files, validate the Compose configuration and build/start the services:

```powershell
docker compose config --quiet
docker compose up -d --build
```

Check service status:

```powershell
docker compose ps -a
```

Expected service behavior:

- `postgres`: running and healthy.
- `redis`: running and healthy.
- `migrate`: exits with code `0` after successfully applying pending migrations.
- `web`: starts after PostgreSQL is healthy and the migration service completes successfully; its health check calls `/api/health/ready`.

View application logs:

```powershell
docker compose logs --tail=100 web
```

Open the application at [http://localhost:3000](http://localhost:3000). The host application port can be changed using `APP_PORT` in the root `.env`.

### Health endpoints

| Endpoint                | Purpose                                                      |
| ----------------------- | ------------------------------------------------------------ |
| `GET /api/health/live`  | Confirms that the application process is responding.         |
| `GET /api/health/ready` | Checks database connectivity and reports Redis availability. |

Example liveness response:

```json
{
  "status": "ok",
  "service": "bookwise"
}
```

Example readiness response:

```json
{
  "status": "ok",
  "checks": {
    "database": "available",
    "redis": "available"
  }
}
```

The readiness endpoint returns HTTP `200` when PostgreSQL is available. Redis is optional, so an unavailable or unconfigured Redis connection does not make the application unready. Database unavailability returns HTTP `503`.

Stop the Compose services with:

```powershell
docker compose down
```

This stops and removes the containers and network but preserves the PostgreSQL named volume. Do not use `docker compose down -v` unless intentionally deleting the database volume.

## Testing and validation

Run the automated test suites:

```powershell
npm run test
npm run test:integration
```

Useful quality checks:

```powershell
npx tsc --noEmit
npm run lint
npm run build
```

The current automated suites contain 25 unit tests and 20 database integration tests. Test counts can change as coverage evolves; the lists below describe the areas covered.

- `npm test` runs the unit tests without requiring a database. The collaboration tests cover organization-and-booking channel naming, delivery to multiple simulated subscribers, non-fatal publishing failures, remote-update decisions, unsaved-draft preservation, and out-of-order or stale events. The broadcast test uses an in-memory event transport; it does not connect to the Pusher network.
- `npm run test:integration` runs the database-backed suites against `bookwise_integration_test`. The loader validates both `INTEGRATION_TEST_DATABASE_URL` (`bookwise_app`) and `INTEGRATION_TEST_MIGRATOR_DATABASE_URL` (`bookwise_migrator`). The application role performs the operations under test; the migrator role is used for isolated fixture setup and cleanup.
- Booking-note integration tests cover concurrent initial creation, competing updates against the same version, stale-update rejection, tenant isolation, and last-editor tracking. The idempotency integration tests cover reservation, replay, hash validation, duplicate completion, tenant isolation, and transaction rollback.
- Organization-settings cache integration tests cover cache miss/population and hit behavior, TTL, invalidation and refresh, tenant isolation, rejection of an outdated generation write, PostgreSQL fallback when no Redis client is available, fallback on Redis read/write failures, and non-fatal invalidation failure. The suite requires local Redis at `127.0.0.1:6379` in addition to the integration-test database.

These automated tests do not represent exhaustive HTTP or browser end-to-end coverage.

### Manual collaborative-notes verification

The following collaborative-notes scenarios have been manually verified with an organization owner and member in separate browser sessions:

| Scenario                    | Verification                                                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared note synchronization | A member's saved note update appears automatically in the owner's open notes page.                                                                |
| Presence                    | Active viewer counts and initials avatars update as collaborators join and leave.                                                                 |
| Typing indicators           | Collaborators see the other editor's typing status.                                                                                               |
| Optimistic concurrency      | A stale save is rejected with a conflict, and the latest saved version remains intact.                                                            |
| Tenant isolation            | Users cannot retrieve another organization's booking notes or subscribe to its booking channel.                                                   |
| Network recovery            | After a genuine network interruption, Pusher reconnects, the presence subscription is restored, and the UI returns to **Live updates connected**. |

The actual Pusher connection, presence, typing, and reconnection behavior are manually verified; the automated collaboration broadcast test uses the in-memory transport described above.

### Manual organization-settings and Redis verification

The following settings and cache scenarios have been manually verified:

| Scenario               | Verification                                                                                                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner settings access  | An organization owner can open `/settings` and load the active organization's settings.                                                                                                                          |
| Member restrictions    | Members do not see the Settings or Billing navigation links and are redirected from the owner-only settings page. The settings update API independently rejects member PATCH requests with HTTP `403 Forbidden`. |
| Settings update        | An owner can update settings through the UI; changes persist after refreshing the page.                                                                                                                          |
| Tenant isolation       | Harbor Dental and Northstar Wellness load separate settings. Northstar's website URL is not returned to Harbor Dental.                                                                                           |
| Redis cache population | A settings read populates the organization-specific Redis key with a five-minute TTL.                                                                                                                            |
| Cache invalidation     | After a successful settings update, the cache entry is invalidated and a subsequent read returns the latest database settings.                                                                                   |
| Redis outage           | With the Redis container stopped, settings still load from PostgreSQL and the UI displays **Database fallback**. A settings update also succeeds in PostgreSQL while cache invalidation reports `false`.         |
| Redis recovery         | After Redis is restarted, settings use the Redis-backed path again and the UI displays **Redis cache active**.                                                                                                   |

A Redis outage during a settings update can leave an existing cached entry stale after recovery until its remaining TTL expires. The five-minute TTL bounds this stale window; the database remains authoritative.

### Manual Stripe billing verification

The following billing scenarios have been manually verified in Stripe test mode:

| Scenario                     | Verification                                                                                                                                                                                                          |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concurrent checkout requests | Two simultaneous requests for the same organization and plan, using different idempotency keys, return the same Stripe subscription ID. One request creates the subscription (`201`) and the other reuses it (`200`). |
| Subscription payment         | Completing payment through Stripe's hosted invoice page changes the subscription from `incomplete` to `active`.                                                                                                       |
| Webhook-driven activation    | Verified `invoice.paid` and `customer.subscription.updated` webhook events are successfully processed and return HTTP `200`.                                                                                          |
| Duplicate webhook delivery   | Resending an already processed Stripe event using `stripe events resend <event-id>` returns HTTP `200` without creating duplicate billing records.                                                                    |
| Database deduplication       | The Stripe event, invoice, and subscription each have exactly one corresponding database record after replaying the event.                                                                                            |

To repeat the duplicate webhook test:

1. Find an already processed event in Stripe test mode.
2. Resend it using the Stripe CLI:

   ```powershell
   stripe events resend <event-id>
   ```

3. Confirm that the local webhook endpoint returns HTTP 200.
4. Verify that the corresponding records remain unique in the database.

Use an organization with no existing active subscription when testing concurrent checkout requests. Keep the Stripe CLI listener running and use test-mode payment credentials.

### 100k-booking dataset, schema migration, and index maintenance

A separate `bookwise_migration_test` database is used for large-dataset testing and online index-maintenance validation. Synthetic performance data is kept separate from the main development database.

#### Seeded dataset

The `scripts/seed-100k-bookings.ts` script generates 100,000 synthetic bookings:

- 50,000 bookings for Harbor Dental Studio.
- 50,000 bookings for Northstar Wellness Center.
- 1,000 synthetic customers in total, split equally between the organizations.
- Eight synthetic services in total, four per organization.
- Bookings distributed across dates before and after the seed anchor date.
- Deterministic IDs and batches of 1,000 records to support repeatable execution.

Each organization has the following booking-status distribution:

| Status    | Bookings per organization |
| --------- | ------------------------: |
| Pending   |                     7,463 |
| Confirmed |                    13,302 |
| Cancelled |                     7,514 |
| Completed |                    16,701 |
| No-show   |                     5,020 |
| **Total** |                **50,000** |

The migration-test database contains 100,006 bookings after seeding, including six pre-existing records. Integrity checks confirmed that there were no orphaned customer or service references.

The seed script validates that its target is exclusively `bookwise_migration_test` on the expected local connection using `bookwise_migrator`. It preserves unrelated fixture organizations and existing records. The main `bookwise` database was not seeded with synthetic performance data and retained its 11 development bookings.

Run the seed script from the project root:

```powershell
npx tsx scripts/seed-100k-bookings.ts
```

#### Backward-compatible schema migration

A two-stage, backward-compatible schema migration was created and tested against the 100k-booking dataset. It adds an optional external reference to a booking without requiring existing rows to be rewritten or populated.

The Prisma model field is:

```prisma
externalReference String? @map("external_reference") @db.Text
```

The migration was split into two files:

1. `20261224150000_add_booking_external_reference` adds the nullable `public.booking.external_reference` column and a `CHECK` constraint. The constraint permits `NULL` or a value containing between 1 and 120 characters. It is added as `NOT VALID`, so existing rows are not scanned while the constraint is initially installed.
2. `20261224160000_validate_booking_external_reference` validates the constraint in a separate migration using `ALTER TABLE ... VALIDATE CONSTRAINT`.

Both migration transactions set `lock_timeout` to five seconds so DDL does not wait indefinitely to acquire the required table lock. The validation stage is separate from the expansion stage, allowing the existing rows to be checked independently after the nullable column and unvalidated constraint are installed.

The two migrations were applied successfully with `prisma migrate deploy` to both `bookwise_migration_test` and `bookwise`. The test database retained all 100,006 bookings, including 50,000 bookings for each performance organization and six pre-existing fixture bookings. The main development database retained its 11 bookings and was not seeded with synthetic data. In both databases, `external_reference` was `NULL` for every existing booking and `booking_external_reference_length_chk` was verified as validated (`convalidated = true`). Both databases reported all 12 migrations applied and up to date.

To test constraint validation under concurrent database activity, the existing 90-second concurrency probe was run against `bookwise_migration_test` while the second migration was deployed. The probe used one connection authenticated as `bookwise_migrator`. Each iteration selected bookings for the Harbor performance organization, executed an `UPDATE` against one fixture booking, and rolled the transaction back so the workload did not alter the seeded data.

| Measurement during constraint validation |        Result |
| ---------------------------------------- | ------------: |
| Successful SELECT operations             |        17,148 |
| Successful UPDATE statements rolled back |        17,148 |
| Workload errors                          |             0 |
| Workload duration                        | 90.00 seconds |

The validation migration completed successfully while the probe was still running. Afterward, the constraint was confirmed as validated, all 100,006 bookings remained present, and organization counts remained 50,000 Harbor bookings, 50,000 Northstar bookings, and six RLS fixture bookings.

This is a controlled demonstration of a backward-compatible PostgreSQL schema migration completing while concurrent database operations continued without observed probe errors. The probe used a single `bookwise_migrator` connection and rolled back its writes; it is not a production-traffic test or a guarantee of zero downtime under every workload.

#### Concurrent index maintenance

The existing index `public.booking_organization_start_idx` was also used for a separate online index-maintenance exercise.

The operation was:

```sql
REINDEX INDEX CONCURRENTLY public.booking_organization_start_idx;
```

It was executed separately against `bookwise_migration_test` and `bookwise`, outside a transaction.

A 90-second concurrent workload probe recorded the following results on the migration-test database:

| Measurement                              | Result |
| ---------------------------------------- | -----: |
| Successful SELECT operations             | 20,746 |
| Successful UPDATE statements rolled back | 20,746 |
| Errors                                   |      0 |

The probe used the migration database connection and `bookwise_migrator` role, rather than the normal application role. UPDATE statements were rolled back and did not persist changes.

Index-maintenance results:

| Database                  |   Duration | Index size before | Index size after |
| ------------------------- | ---------: | ----------------: | ---------------: |
| `bookwise_migration_test` | 855.834 ms |          1,752 KB |         1,248 KB |
| `bookwise`                |  57.624 ms |             16 KB |            16 KB |

After the operation, the index was verified as valid and ready. All 100,006 bookings remained present in the migration-test database, and all 11 bookings in the main development database were preserved. This index-maintenance exercise is separate from the backward-compatible schema migration described above. `REINDEX INDEX CONCURRENTLY` is online index maintenance, not a Prisma schema migration.

## API documentation

The booking-management API reference is maintained in [`docs/api.md`](docs/api.md). It documents the booking endpoints, authentication requirements, query parameters, idempotency behavior, and standard error responses. The collaborative-notes API is implemented by `GET` and `PUT /api/bookings/[id]/notes`, with Pusher channel authorization handled by `/api/pusher/auth`.

Organization settings are exposed through `GET` and `PATCH /api/organization/settings`. Only organization owners with an active subscription can read or update organization settings. `GET /api/organization/time-zone` remains available to authenticated organization members with an active subscription for booking-calendar timezone lookup. Redis cache status is included in the settings API response.

The [Postman collection](docs/postman-collection.json) provides an importable set of requests and test scripts for the booking lifecycle and booking list filters. Configure the required collection variables and select the `Bookwise local` environment before running the tests.
