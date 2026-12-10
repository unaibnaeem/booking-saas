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

## Tech stack

- Next.js 16 App Router
- React 19 and TypeScript
- Tailwind CSS v4
- Better Auth
- Prisma ORM 7 with `@prisma/adapter-pg`
- PostgreSQL 18
- Stripe for subscription payments, payment-method setup, and webhooks
- Pusher Channels (`pusher` server SDK and `pusher-js` client SDK) for real-time collaboration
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

# Pusher Channels
NEXT_PUBLIC_PUSHER_KEY=replace-with-pusher-app-key
NEXT_PUBLIC_PUSHER_CLUSTER=ap2
PUSHER_APP_ID=replace-with-pusher-app-id
PUSHER_SECRET=replace-with-pusher-app-secret

# Stripe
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

### 3. Start PostgreSQL

```powershell
docker compose up -d
docker compose ps
```

`compose.yaml` starts PostgreSQL 18.7, publishes it on `127.0.0.1`, persists data in a Docker volume, and includes a readiness health check.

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

   Keep the other Stripe environment variables configured with your test-mode secret key and the Basic, Pro, and Business test Price IDs. Restart `npm run dev` after changing `.env` so the application loads the webhook signing secret.

5. Keep the Stripe CLI listener running in the second terminal while testing checkout, subscription changes, invoice events, and payment-method updates. Stop it with `Ctrl+C` when you finish local testing.

The listener forwards the selected events to `http://localhost:3000/api/webhooks/stripe`.

### 8. Configure Pusher Channels for collaborative notes

1. Create or open a Pusher Channels app and copy its app ID, key, secret, and cluster into the Pusher variables in `.env`.
2. Keep `NEXT_PUBLIC_PUSHER_KEY` and `NEXT_PUBLIC_PUSHER_CLUSTER` aligned with the same Pusher app used by the server credentials.
3. Enable **Client Events** in the Pusher app settings. The collaborative notes UI uses client events on its presence channel for typing indicators.
4. Restart the Next.js development server after changing the Pusher environment variables.

The Pusher secret is server-only and must never be exposed through a `NEXT_PUBLIC_` variable or committed to source control. Presence-channel authorization is performed by `/api/pusher/auth` after the server verifies the user's access to the organization and booking.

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

The current automated suites contain 25 unit tests and 12 database integration tests. Test counts can change as coverage evolves; the lists below describe the areas covered.

- `npm test` runs the unit tests without requiring a database. The collaboration tests cover organization-and-booking channel naming, delivery to multiple simulated subscribers, non-fatal publishing failures, remote-update decisions, unsaved-draft preservation, and out-of-order or stale events. The broadcast test uses an in-memory event transport; it does not connect to the Pusher network.
- `npm run test:integration` runs the database-backed suites against `bookwise_integration_test`. The loader validates both `INTEGRATION_TEST_DATABASE_URL` (`bookwise_app`) and `INTEGRATION_TEST_MIGRATOR_DATABASE_URL` (`bookwise_migrator`). The application role performs the operations under test; the migrator role is used for isolated fixture setup and cleanup.
- Booking-note integration tests cover concurrent initial creation, competing updates against the same version, stale-update rejection, tenant isolation, and last-editor tracking. The idempotency integration tests cover reservation, replay, hash validation, duplicate completion, tenant isolation, and transaction rollback.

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

## API documentation

The booking-management API reference is maintained in [`docs/api.md`](docs/api.md). It documents the booking endpoints, authentication requirements, query parameters, idempotency behavior, and standard error responses. The collaborative-notes API is implemented by `GET` and `PUT /api/bookings/[id]/notes`, with Pusher channel authorization handled by `/api/pusher/auth`.

The [Postman collection](docs/postman-collection.json) provides an importable set of requests and test scripts for the booking lifecycle and booking list filters. Configure the required collection variables and select the `Bookwise local` environment before running the tests.
