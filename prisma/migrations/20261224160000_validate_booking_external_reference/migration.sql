BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.booking
    VALIDATE CONSTRAINT booking_external_reference_length_chk;

COMMIT;
