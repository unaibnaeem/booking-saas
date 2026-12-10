-- CreateTable
CREATE TABLE "booking_note" (
    "organization_id" TEXT NOT NULL,
    "booking_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "booking_note_pkey" PRIMARY KEY ("organization_id","booking_id")
);

-- AddForeignKey
ALTER TABLE "booking_note" ADD CONSTRAINT "booking_note_organization_id_booking_id_fkey" FOREIGN KEY ("organization_id", "booking_id") REFERENCES "booking"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_note" ADD CONSTRAINT "booking_note_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- BOOKWISE: BOOKING NOTE CONSTRAINTS

ALTER TABLE public.booking_note
ADD CONSTRAINT booking_note_version_positive_chk
CHECK (version > 0);


-- BOOKWISE: BOOKING NOTE TABLE OWNERSHIP

ALTER TABLE public.booking_note
OWNER TO bookwise_migrator;


-- BOOKWISE: BOOKING NOTE ROW-LEVEL SECURITY

ALTER TABLE public.booking_note
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.booking_note
FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation
ON public.booking_note
TO bookwise_app
USING (
    organization_id =
    current_setting('app.current_organization_id', true)
)
WITH CHECK (
    organization_id =
    current_setting('app.current_organization_id', true)
);

CREATE POLICY migration_role_access
ON public.booking_note
TO bookwise_migrator
USING (true)
WITH CHECK (true);


-- BOOKWISE: BOOKING NOTE APPLICATION PERMISSIONS

REVOKE ALL PRIVILEGES
ON TABLE public.booking_note
FROM PUBLIC, bookwise_app;

GRANT SELECT, INSERT, UPDATE
ON TABLE public.booking_note
TO bookwise_app;
