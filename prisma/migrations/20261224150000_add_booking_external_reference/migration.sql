BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.booking
    ADD COLUMN external_reference TEXT,
    ADD CONSTRAINT booking_external_reference_length_chk
        CHECK (
            external_reference IS NULL
            OR char_length(external_reference) BETWEEN 1 AND 120
        ) NOT VALID;

COMMIT;
