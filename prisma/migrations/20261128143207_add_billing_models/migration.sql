-- CreateTable
CREATE TABLE "billing_account" (
    "organization_id" TEXT NOT NULL,
    "stripe_customer_id" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "billing_account_pkey" PRIMARY KEY ("organization_id")
);

-- CreateTable
CREATE TABLE "subscription" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "stripe_subscription_id" VARCHAR(255) NOT NULL,
    "stripe_price_id" VARCHAR(255) NOT NULL,
    "plan_code" VARCHAR(32) NOT NULL,
    "status" VARCHAR(32) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "billing_interval" VARCHAR(16) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "current_period_start" TIMESTAMPTZ(6),
    "current_period_end" TIMESTAMPTZ(6),
    "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
    "cancel_at" TIMESTAMPTZ(6),
    "canceled_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),
    "last_stripe_event_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "stripe_invoice_id" VARCHAR(255) NOT NULL,
    "number" VARCHAR(100),
    "status" VARCHAR(32) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "subtotal" BIGINT NOT NULL,
    "total" BIGINT NOT NULL,
    "amount_due" BIGINT NOT NULL,
    "amount_paid" BIGINT NOT NULL,
    "amount_remaining" BIGINT NOT NULL,
    "billing_reason" VARCHAR(50),
    "period_start" TIMESTAMPTZ(6),
    "period_end" TIMESTAMPTZ(6),
    "issued_at" TIMESTAMPTZ(6),
    "due_at" TIMESTAMPTZ(6),
    "paid_at" TIMESTAMPTZ(6),
    "hosted_invoice_url" TEXT,
    "invoice_pdf" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stripe_event" (
    "stripe_event_id" VARCHAR(255) NOT NULL,
    "type" VARCHAR(255) NOT NULL,
    "object_id" VARCHAR(255),
    "livemode" BOOLEAN NOT NULL DEFAULT false,
    "stripe_created_at" TIMESTAMPTZ(6) NOT NULL,
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripe_event_pkey" PRIMARY KEY ("stripe_event_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "billing_account_stripe_customer_id_unique" ON "billing_account"("stripe_customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_stripe_subscription_id_unique" ON "subscription"("stripe_subscription_id");

-- CreateIndex
CREATE INDEX "subscription_organization_status_idx" ON "subscription"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_organization_id_id_unique" ON "subscription"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_stripe_invoice_id_unique" ON "invoice"("stripe_invoice_id");

-- CreateIndex
CREATE INDEX "invoice_organization_issued_idx" ON "invoice"("organization_id", "issued_at");

-- CreateIndex
CREATE INDEX "invoice_organization_status_idx" ON "invoice"("organization_id", "status");

-- CreateIndex
CREATE INDEX "stripe_event_type_received_idx" ON "stripe_event"("type", "received_at");

-- AddForeignKey
ALTER TABLE "billing_account" ADD CONSTRAINT "billing_account_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "auth"."organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "billing_account"("organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_organization_id_subscription_id_fkey" FOREIGN KEY ("organization_id", "subscription_id") REFERENCES "subscription"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- BOOKWISE: BILLING DATA CONSTRAINTS

-- Billing account
ALTER TABLE public.billing_account
ADD CONSTRAINT billing_account_stripe_customer_id_chk
CHECK (
    stripe_customer_id IS NULL
    OR (
        length(btrim(stripe_customer_id)) > 0
        AND stripe_customer_id = btrim(stripe_customer_id)
    )
);


-- Subscription
ALTER TABLE public.subscription
ADD CONSTRAINT subscription_stripe_id_chk
CHECK (
    length(btrim(stripe_subscription_id)) > 0
    AND stripe_subscription_id = btrim(stripe_subscription_id)
),
ADD CONSTRAINT subscription_stripe_price_id_chk
CHECK (
    length(btrim(stripe_price_id)) > 0
    AND stripe_price_id = btrim(stripe_price_id)
),
ADD CONSTRAINT subscription_plan_code_chk
CHECK (
    length(btrim(plan_code)) > 0
    AND plan_code = btrim(plan_code)
),
ADD CONSTRAINT subscription_status_chk
CHECK (
    length(btrim(status)) > 0
    AND status = btrim(status)
),
ADD CONSTRAINT subscription_currency_chk
CHECK (currency::text ~ '^[a-z]{3}$'),
ADD CONSTRAINT subscription_billing_interval_chk
CHECK (
    billing_interval IN ('day', 'week', 'month', 'year')
),
ADD CONSTRAINT subscription_quantity_chk
CHECK (quantity > 0),
ADD CONSTRAINT subscription_period_chk
CHECK (
    current_period_start IS NULL
    OR current_period_end IS NULL
    OR current_period_end > current_period_start
);


-- Invoice
ALTER TABLE public.invoice
ADD CONSTRAINT invoice_stripe_id_chk
CHECK (
    length(btrim(stripe_invoice_id)) > 0
    AND stripe_invoice_id = btrim(stripe_invoice_id)
),
ADD CONSTRAINT invoice_status_chk
CHECK (
    length(btrim(status)) > 0
    AND status = btrim(status)
),
ADD CONSTRAINT invoice_currency_chk
CHECK (currency::text ~ '^[a-z]{3}$'),
ADD CONSTRAINT invoice_period_chk
CHECK (
    period_start IS NULL
    OR period_end IS NULL
    OR period_end > period_start
);


-- Stripe webhook event
ALTER TABLE public.stripe_event
ADD CONSTRAINT stripe_event_id_chk
CHECK (
    length(btrim(stripe_event_id)) > 0
    AND stripe_event_id = btrim(stripe_event_id)
),
ADD CONSTRAINT stripe_event_type_chk
CHECK (
    length(btrim(type)) > 0
    AND type = btrim(type)
);


-- BOOKWISE: BILLING TABLE OWNERSHIP

ALTER TABLE public.billing_account
OWNER TO bookwise_migrator;

ALTER TABLE public.subscription
OWNER TO bookwise_migrator;

ALTER TABLE public.invoice
OWNER TO bookwise_migrator;

ALTER TABLE public.stripe_event
OWNER TO bookwise_migrator;


-- BOOKWISE: TENANT ROW-LEVEL SECURITY

-- Billing Account
ALTER TABLE public.billing_account
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.billing_account
FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation
ON public.billing_account
TO bookwise_app
USING (
    organization_id =
    current_setting('app.current_organization_id', true)
)
WITH CHECK (
    organization_id =
    current_setting('app.current_organization_id', true)
);


-- Subscription
ALTER TABLE public.subscription
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.subscription
FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation
ON public.subscription
TO bookwise_app
USING (
    organization_id =
    current_setting('app.current_organization_id', true)
)
WITH CHECK (
    organization_id =
    current_setting('app.current_organization_id', true)
);


-- Invoice
ALTER TABLE public.invoice
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.invoice
FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation
ON public.invoice
TO bookwise_app
USING (
    organization_id =
    current_setting('app.current_organization_id', true)
)
WITH CHECK (
    organization_id =
    current_setting('app.current_organization_id', true)
);


-- Migration role access
CREATE POLICY migration_role_access
ON public.billing_account
TO bookwise_migrator
USING (true)
WITH CHECK (true);

CREATE POLICY migration_role_access
ON public.subscription
TO bookwise_migrator
USING (true)
WITH CHECK (true);

CREATE POLICY migration_role_access
ON public.invoice
TO bookwise_migrator
USING (true)
WITH CHECK (true);


-- BOOKWISE: STRIPE EVENT ACCESS

-- Stripe events are platform-level records.
-- They do not belong to an individual organization.

ALTER TABLE public.stripe_event
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.stripe_event
FORCE ROW LEVEL SECURITY;

-- Application can only insert verified event records.
-- Duplicate handling will use INSERT ... ON CONFLICT DO NOTHING.
CREATE POLICY webhook_event_insert_only
ON public.stripe_event
FOR INSERT
TO bookwise_app
WITH CHECK (true);

CREATE POLICY migration_role_access
ON public.stripe_event
TO bookwise_migrator
USING (true)
WITH CHECK (true);


-- BOOKWISE: APPLICATION PERMISSIONS

-- Tenant-scoped billing records:
-- No DELETE permission, preserving billing history.

REVOKE ALL PRIVILEGES
ON TABLE
    public.billing_account,
    public.subscription,
    public.invoice
FROM PUBLIC, bookwise_app;

GRANT SELECT, INSERT, UPDATE
ON TABLE
    public.billing_account,
    public.subscription,
    public.invoice
TO bookwise_app;


-- Stripe events: insert-only application access.

REVOKE ALL PRIVILEGES
ON TABLE public.stripe_event
FROM PUBLIC, bookwise_app;

GRANT INSERT
ON TABLE public.stripe_event
TO bookwise_app;
