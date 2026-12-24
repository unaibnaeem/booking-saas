--
-- PostgreSQL database dump
--


-- Dumped from database version 18.7
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: auth; Type: SCHEMA; Schema: -; Owner: bookwise_migrator
--

CREATE SCHEMA auth;


ALTER SCHEMA auth OWNER TO bookwise_migrator;

--
-- Name: drizzle; Type: SCHEMA; Schema: -; Owner: bookwise_migrator
--

CREATE SCHEMA drizzle;


ALTER SCHEMA drizzle OWNER TO bookwise_migrator;

--
-- Name: btree_gist; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;


--
-- Name: citext; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA public;


--
-- Name: booking_status; Type: TYPE; Schema: public; Owner: bookwise_migrator
--

CREATE TYPE public.booking_status AS ENUM (
    'PENDING',
    'CONFIRMED',
    'CANCELLED',
    'COMPLETED',
    'NO_SHOW'
);


ALTER TYPE public.booking_status OWNER TO bookwise_migrator;

--
-- Name: resource_type; Type: TYPE; Schema: public; Owner: bookwise_migrator
--

CREATE TYPE public.resource_type AS ENUM (
    'STAFF',
    'ROOM',
    'EQUIPMENT'
);


ALTER TYPE public.resource_type OWNER TO bookwise_migrator;

--
-- Name: set_booking_resource_initial_release(); Type: FUNCTION; Schema: public; Owner: bookwise_migrator
--

CREATE FUNCTION public.set_booking_resource_initial_release() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'pg_temp'
    AS $$
DECLARE
    booking_status_value public.booking_status;
BEGIN
    SELECT b.status
    INTO booking_status_value
    FROM public.booking AS b
    WHERE b.organization_id = NEW.organization_id
      AND b.id = NEW.booking_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Cannot allocate resources for a missing booking'
            USING ERRCODE = '23503';
    END IF;

    IF booking_status_value IN (
        'CANCELLED'::public.booking_status,
        'COMPLETED'::public.booking_status,
        'NO_SHOW'::public.booking_status
    ) THEN
        NEW.released_at := pg_catalog.statement_timestamp();
    ELSE
        -- Never allow an application INSERT to mark an active
        -- booking allocation as already released.
        NEW.released_at := NULL;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.set_booking_resource_initial_release() OWNER TO bookwise_migrator;

--
-- Name: sync_booking_resource_release(); Type: FUNCTION; Schema: public; Owner: bookwise_migrator
--

CREATE FUNCTION public.sync_booking_resource_release() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'pg_temp'
    AS $$
BEGIN
    UPDATE public.booking_resource AS allocation
    SET
        reserved_starts_at =
            CASE
                WHEN NEW.starts_at IS DISTINCT FROM OLD.starts_at
                THEN NEW.starts_at
                     + (allocation.reserved_starts_at - OLD.starts_at)
                ELSE allocation.reserved_starts_at
            END,

        reserved_ends_at =
            CASE
                WHEN NEW.ends_at IS DISTINCT FROM OLD.ends_at
                THEN NEW.ends_at
                     + (allocation.reserved_ends_at - OLD.ends_at)
                ELSE allocation.reserved_ends_at
            END,

        released_at =
            CASE
                WHEN NEW.status IN (
                    'CANCELLED'::public.booking_status,
                    'COMPLETED'::public.booking_status,
                    'NO_SHOW'::public.booking_status
                )
                THEN COALESCE(
                    allocation.released_at,
                    pg_catalog.statement_timestamp()
                )
                ELSE NULL
            END

    WHERE allocation.organization_id = NEW.organization_id
      AND allocation.booking_id = NEW.id
      AND (
          NEW.starts_at IS DISTINCT FROM OLD.starts_at
          OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
          OR (
              NEW.status IN (
                  'CANCELLED'::public.booking_status,
                  'COMPLETED'::public.booking_status,
                  'NO_SHOW'::public.booking_status
              )
              AND allocation.released_at IS NULL
          )
          OR (
              NEW.status NOT IN (
                  'CANCELLED'::public.booking_status,
                  'COMPLETED'::public.booking_status,
                  'NO_SHOW'::public.booking_status
              )
              AND allocation.released_at IS NOT NULL
          )
      );

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.sync_booking_resource_release() OWNER TO bookwise_migrator;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: account; Type: TABLE; Schema: auth; Owner: bookwise_migrator
--

CREATE TABLE auth.account (
    id text NOT NULL,
    account_id text NOT NULL,
    provider_id text NOT NULL,
    user_id text NOT NULL,
    access_token text,
    refresh_token text,
    id_token text,
    access_token_expires_at timestamp without time zone,
    refresh_token_expires_at timestamp without time zone,
    scope text,
    password text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone NOT NULL
);


ALTER TABLE auth.account OWNER TO bookwise_migrator;

--
-- Name: invitation; Type: TABLE; Schema: auth; Owner: bookwise_migrator
--

CREATE TABLE auth.invitation (
    id text NOT NULL,
    organization_id text NOT NULL,
    email text NOT NULL,
    role text,
    status text DEFAULT 'pending'::text NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    inviter_id text NOT NULL
);


ALTER TABLE auth.invitation OWNER TO bookwise_migrator;

--
-- Name: member; Type: TABLE; Schema: auth; Owner: bookwise_migrator
--

CREATE TABLE auth.member (
    id text NOT NULL,
    organization_id text NOT NULL,
    user_id text NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    created_at timestamp without time zone NOT NULL
);


ALTER TABLE auth.member OWNER TO bookwise_migrator;

--
-- Name: organization; Type: TABLE; Schema: auth; Owner: bookwise_migrator
--

CREATE TABLE auth.organization (
    id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    logo text,
    created_at timestamp without time zone NOT NULL,
    metadata text
);


ALTER TABLE auth.organization OWNER TO bookwise_migrator;

--
-- Name: session; Type: TABLE; Schema: auth; Owner: bookwise_migrator
--

CREATE TABLE auth.session (
    id text NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    token text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone NOT NULL,
    ip_address text,
    user_agent text,
    user_id text NOT NULL,
    active_organization_id text
);


ALTER TABLE auth.session OWNER TO bookwise_migrator;

--
-- Name: user; Type: TABLE; Schema: auth; Owner: bookwise_migrator
--

CREATE TABLE auth."user" (
    id text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    email_verified boolean DEFAULT false NOT NULL,
    image text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE auth."user" OWNER TO bookwise_migrator;

--
-- Name: verification; Type: TABLE; Schema: auth; Owner: bookwise_migrator
--

CREATE TABLE auth.verification (
    id text NOT NULL,
    identifier text NOT NULL,
    value text NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


ALTER TABLE auth.verification OWNER TO bookwise_migrator;

--
-- Name: __drizzle_migrations; Type: TABLE; Schema: drizzle; Owner: bookwise_migrator
--

CREATE TABLE drizzle.__drizzle_migrations (
    id integer NOT NULL,
    hash text NOT NULL,
    created_at bigint
);


ALTER TABLE drizzle.__drizzle_migrations OWNER TO bookwise_migrator;

--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE; Schema: drizzle; Owner: bookwise_migrator
--

CREATE SEQUENCE drizzle.__drizzle_migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE drizzle.__drizzle_migrations_id_seq OWNER TO bookwise_migrator;

--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE OWNED BY; Schema: drizzle; Owner: bookwise_migrator
--

ALTER SEQUENCE drizzle.__drizzle_migrations_id_seq OWNED BY drizzle.__drizzle_migrations.id;


--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO bookwise_migrator;

--
-- Name: availability_override; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.availability_override (
    id text NOT NULL,
    organization_id text NOT NULL,
    resource_id text NOT NULL,
    starts_at timestamp(6) with time zone NOT NULL,
    ends_at timestamp(6) with time zone NOT NULL,
    is_available boolean NOT NULL,
    reason character varying(250),
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT availability_override_valid_interval_chk CHECK ((starts_at < ends_at))
);

ALTER TABLE ONLY public.availability_override FORCE ROW LEVEL SECURITY;


ALTER TABLE public.availability_override OWNER TO bookwise_migrator;

--
-- Name: availability_rule; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.availability_rule (
    id text NOT NULL,
    organization_id text NOT NULL,
    resource_id text NOT NULL,
    day_of_week integer NOT NULL,
    start_minute integer NOT NULL,
    end_minute integer NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT availability_rule_valid_interval_chk CHECK ((((day_of_week >= 1) AND (day_of_week <= 7)) AND (start_minute >= 0) AND (start_minute < 1440) AND (end_minute > 0) AND (end_minute <= 1440) AND (start_minute < end_minute)))
);

ALTER TABLE ONLY public.availability_rule FORCE ROW LEVEL SECURITY;


ALTER TABLE public.availability_rule OWNER TO bookwise_migrator;

--
-- Name: billing_account; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.billing_account (
    organization_id text NOT NULL,
    stripe_customer_id character varying(255),
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT billing_account_stripe_customer_id_chk CHECK (((stripe_customer_id IS NULL) OR ((length(btrim((stripe_customer_id)::text)) > 0) AND ((stripe_customer_id)::text = btrim((stripe_customer_id)::text)))))
);

ALTER TABLE ONLY public.billing_account FORCE ROW LEVEL SECURITY;


ALTER TABLE public.billing_account OWNER TO bookwise_migrator;

--
-- Name: bookable_resource; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.bookable_resource (
    id text NOT NULL,
    organization_id text NOT NULL,
    name character varying(120) NOT NULL,
    type public.resource_type NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT bookable_resource_name_not_empty_chk CHECK ((length(btrim((name)::text)) > 0))
);

ALTER TABLE ONLY public.bookable_resource FORCE ROW LEVEL SECURITY;


ALTER TABLE public.bookable_resource OWNER TO bookwise_migrator;

--
-- Name: booking; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.booking (
    id text NOT NULL,
    organization_id text NOT NULL,
    customer_id text NOT NULL,
    service_id text NOT NULL,
    status public.booking_status DEFAULT 'PENDING'::public.booking_status NOT NULL,
    starts_at timestamp(6) with time zone NOT NULL,
    ends_at timestamp(6) with time zone NOT NULL,
    service_name character varying(120) NOT NULL,
    service_duration_minutes integer NOT NULL,
    price_amount numeric(12,2) NOT NULL,
    currency_code character(3) NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT booking_currency_code_chk CHECK ((btrim((currency_code)::text) ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT booking_price_nonnegative_chk CHECK ((price_amount >= (0)::numeric)),
    CONSTRAINT booking_service_duration_positive_chk CHECK ((service_duration_minutes > 0)),
    CONSTRAINT booking_service_name_not_empty_chk CHECK ((length(btrim((service_name)::text)) > 0)),
    CONSTRAINT booking_valid_interval_chk CHECK ((starts_at < ends_at))
);

ALTER TABLE ONLY public.booking FORCE ROW LEVEL SECURITY;


ALTER TABLE public.booking OWNER TO bookwise_migrator;

--
-- Name: booking_note; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.booking_note (
    organization_id text NOT NULL,
    booking_id text NOT NULL,
    content text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    updated_by_id text,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT booking_note_version_positive_chk CHECK ((version > 0))
);

ALTER TABLE ONLY public.booking_note FORCE ROW LEVEL SECURITY;


ALTER TABLE public.booking_note OWNER TO bookwise_migrator;

--
-- Name: booking_resource; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.booking_resource (
    organization_id text NOT NULL,
    booking_id text NOT NULL,
    service_id text NOT NULL,
    requirement_id text NOT NULL,
    resource_id text NOT NULL,
    resource_type public.resource_type NOT NULL,
    reserved_starts_at timestamp(6) with time zone NOT NULL,
    reserved_ends_at timestamp(6) with time zone NOT NULL,
    released_at timestamp(6) with time zone,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT booking_resource_valid_interval_chk CHECK ((reserved_starts_at < reserved_ends_at))
);

ALTER TABLE ONLY public.booking_resource FORCE ROW LEVEL SECURITY;


ALTER TABLE public.booking_resource OWNER TO bookwise_migrator;

--
-- Name: customer; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.customer (
    id text NOT NULL,
    organization_id text NOT NULL,
    name character varying(120) NOT NULL,
    email public.citext,
    phone character varying(30),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT customer_email_valid_length_chk CHECK (((email IS NULL) OR (((length((email)::text) >= 3) AND (length((email)::text) <= 320)) AND (btrim((email)::text) = (email)::text)))),
    CONSTRAINT customer_name_not_empty_chk CHECK ((length(btrim((name)::text)) > 0))
);

ALTER TABLE ONLY public.customer FORCE ROW LEVEL SECURITY;


ALTER TABLE public.customer OWNER TO bookwise_migrator;

--
-- Name: idempotency_record; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.idempotency_record (
    organization_id text NOT NULL,
    key character varying(255) NOT NULL,
    request_hash character(64) NOT NULL,
    response_status integer,
    response_body jsonb,
    expires_at timestamp(6) with time zone NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT idempotency_record_expiration_chk CHECK ((expires_at > created_at)),
    CONSTRAINT idempotency_record_key_not_empty_chk CHECK (((length(btrim((key)::text)) > 0) AND ((key)::text = btrim((key)::text)))),
    CONSTRAINT idempotency_record_request_hash_format_chk CHECK (((request_hash)::text ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT idempotency_record_response_pair_chk CHECK ((((response_status IS NULL) AND (response_body IS NULL)) OR ((response_status IS NOT NULL) AND (response_body IS NOT NULL) AND (jsonb_typeof(response_body) = 'object'::text)))),
    CONSTRAINT idempotency_record_response_status_chk CHECK (((response_status IS NULL) OR ((response_status >= 200) AND (response_status <= 599))))
);

ALTER TABLE ONLY public.idempotency_record FORCE ROW LEVEL SECURITY;


ALTER TABLE public.idempotency_record OWNER TO bookwise_migrator;

--
-- Name: invoice; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.invoice (
    id text NOT NULL,
    organization_id text NOT NULL,
    subscription_id text NOT NULL,
    stripe_invoice_id character varying(255) NOT NULL,
    number character varying(100),
    status character varying(32) NOT NULL,
    currency character(3) NOT NULL,
    subtotal bigint NOT NULL,
    total bigint NOT NULL,
    amount_due bigint NOT NULL,
    amount_paid bigint NOT NULL,
    amount_remaining bigint NOT NULL,
    billing_reason character varying(50),
    period_start timestamp(6) with time zone,
    period_end timestamp(6) with time zone,
    issued_at timestamp(6) with time zone,
    due_at timestamp(6) with time zone,
    paid_at timestamp(6) with time zone,
    hosted_invoice_url text,
    invoice_pdf text,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT invoice_currency_chk CHECK (((currency)::text ~ '^[a-z]{3}$'::text)),
    CONSTRAINT invoice_period_chk CHECK (((period_start IS NULL) OR (period_end IS NULL) OR (period_end > period_start))),
    CONSTRAINT invoice_status_chk CHECK (((length(btrim((status)::text)) > 0) AND ((status)::text = btrim((status)::text)))),
    CONSTRAINT invoice_stripe_id_chk CHECK (((length(btrim((stripe_invoice_id)::text)) > 0) AND ((stripe_invoice_id)::text = btrim((stripe_invoice_id)::text))))
);

ALTER TABLE ONLY public.invoice FORCE ROW LEVEL SECURITY;


ALTER TABLE public.invoice OWNER TO bookwise_migrator;

--
-- Name: organization_settings; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.organization_settings (
    organization_id text NOT NULL,
    time_zone character varying(64) DEFAULT 'UTC'::character varying NOT NULL,
    currency_code character(3) NOT NULL,
    contact_email text,
    contact_phone text,
    website_url text,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT organization_settings_currency_code_chk CHECK ((btrim((currency_code)::text) ~ '^[A-Z]{3}$'::text))
);

ALTER TABLE ONLY public.organization_settings FORCE ROW LEVEL SECURITY;


ALTER TABLE public.organization_settings OWNER TO bookwise_migrator;

--
-- Name: service; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.service (
    id text NOT NULL,
    organization_id text NOT NULL,
    name character varying(120) NOT NULL,
    slug character varying(140) NOT NULL,
    description text,
    duration_minutes integer NOT NULL,
    buffer_before_minutes integer DEFAULT 0 NOT NULL,
    buffer_after_minutes integer DEFAULT 0 NOT NULL,
    price_amount numeric(12,2) NOT NULL,
    currency_code character(3) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT service_buffer_after_nonnegative_chk CHECK ((buffer_after_minutes >= 0)),
    CONSTRAINT service_buffer_before_nonnegative_chk CHECK ((buffer_before_minutes >= 0)),
    CONSTRAINT service_currency_code_chk CHECK ((btrim((currency_code)::text) ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT service_duration_positive_chk CHECK ((duration_minutes > 0)),
    CONSTRAINT service_name_not_empty_chk CHECK ((length(btrim((name)::text)) > 0)),
    CONSTRAINT service_price_nonnegative_chk CHECK ((price_amount >= (0)::numeric)),
    CONSTRAINT service_slug_not_empty_chk CHECK ((length(btrim((slug)::text)) > 0))
);

ALTER TABLE ONLY public.service FORCE ROW LEVEL SECURITY;


ALTER TABLE public.service OWNER TO bookwise_migrator;

--
-- Name: service_resource; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.service_resource (
    organization_id text NOT NULL,
    service_id text NOT NULL,
    requirement_id text CONSTRAINT service_resource_requirement_id_not_null1 NOT NULL,
    resource_id text NOT NULL,
    resource_type public.resource_type NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

ALTER TABLE ONLY public.service_resource FORCE ROW LEVEL SECURITY;


ALTER TABLE public.service_resource OWNER TO bookwise_migrator;

--
-- Name: service_resource_requirement; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.service_resource_requirement (
    id text NOT NULL,
    organization_id text NOT NULL,
    service_id text NOT NULL,
    name character varying(120) NOT NULL,
    resource_type public.resource_type NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT service_resource_requirement_name_not_empty_chk CHECK ((length(btrim((name)::text)) > 0)),
    CONSTRAINT service_resource_requirement_quantity_positive_chk CHECK ((quantity > 0))
);

ALTER TABLE ONLY public.service_resource_requirement FORCE ROW LEVEL SECURITY;


ALTER TABLE public.service_resource_requirement OWNER TO bookwise_migrator;

--
-- Name: stripe_event; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.stripe_event (
    stripe_event_id character varying(255) NOT NULL,
    type character varying(255) NOT NULL,
    object_id character varying(255),
    livemode boolean DEFAULT false NOT NULL,
    stripe_created_at timestamp(6) with time zone NOT NULL,
    received_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT stripe_event_id_chk CHECK (((length(btrim((stripe_event_id)::text)) > 0) AND ((stripe_event_id)::text = btrim((stripe_event_id)::text)))),
    CONSTRAINT stripe_event_type_chk CHECK (((length(btrim((type)::text)) > 0) AND ((type)::text = btrim((type)::text))))
);

ALTER TABLE ONLY public.stripe_event FORCE ROW LEVEL SECURITY;


ALTER TABLE public.stripe_event OWNER TO bookwise_migrator;

--
-- Name: subscription; Type: TABLE; Schema: public; Owner: bookwise_migrator
--

CREATE TABLE public.subscription (
    id text NOT NULL,
    organization_id text NOT NULL,
    stripe_subscription_id character varying(255) NOT NULL,
    stripe_price_id character varying(255) NOT NULL,
    plan_code character varying(32) NOT NULL,
    status character varying(32) NOT NULL,
    currency character(3) NOT NULL,
    billing_interval character varying(16) NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    current_period_start timestamp(6) with time zone,
    current_period_end timestamp(6) with time zone,
    cancel_at_period_end boolean DEFAULT false NOT NULL,
    cancel_at timestamp(6) with time zone,
    canceled_at timestamp(6) with time zone,
    ended_at timestamp(6) with time zone,
    last_stripe_event_at timestamp(6) with time zone,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT subscription_billing_interval_chk CHECK (((billing_interval)::text = ANY ((ARRAY['day'::character varying, 'week'::character varying, 'month'::character varying, 'year'::character varying])::text[]))),
    CONSTRAINT subscription_currency_chk CHECK (((currency)::text ~ '^[a-z]{3}$'::text)),
    CONSTRAINT subscription_period_chk CHECK (((current_period_start IS NULL) OR (current_period_end IS NULL) OR (current_period_end > current_period_start))),
    CONSTRAINT subscription_plan_code_chk CHECK (((length(btrim((plan_code)::text)) > 0) AND ((plan_code)::text = btrim((plan_code)::text)))),
    CONSTRAINT subscription_quantity_chk CHECK ((quantity > 0)),
    CONSTRAINT subscription_status_chk CHECK (((length(btrim((status)::text)) > 0) AND ((status)::text = btrim((status)::text)))),
    CONSTRAINT subscription_stripe_id_chk CHECK (((length(btrim((stripe_subscription_id)::text)) > 0) AND ((stripe_subscription_id)::text = btrim((stripe_subscription_id)::text)))),
    CONSTRAINT subscription_stripe_price_id_chk CHECK (((length(btrim((stripe_price_id)::text)) > 0) AND ((stripe_price_id)::text = btrim((stripe_price_id)::text))))
);

ALTER TABLE ONLY public.subscription FORCE ROW LEVEL SECURITY;


ALTER TABLE public.subscription OWNER TO bookwise_migrator;

--
-- Name: __drizzle_migrations id; Type: DEFAULT; Schema: drizzle; Owner: bookwise_migrator
--

ALTER TABLE ONLY drizzle.__drizzle_migrations ALTER COLUMN id SET DEFAULT nextval('drizzle.__drizzle_migrations_id_seq'::regclass);


--
-- Name: account account_pkey; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (id);


--
-- Name: invitation invitation_pkey; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.invitation
    ADD CONSTRAINT invitation_pkey PRIMARY KEY (id);


--
-- Name: member member_pkey; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.member
    ADD CONSTRAINT member_pkey PRIMARY KEY (id);


--
-- Name: organization organization_pkey; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.organization
    ADD CONSTRAINT organization_pkey PRIMARY KEY (id);


--
-- Name: organization organization_slug_unique; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.organization
    ADD CONSTRAINT organization_slug_unique UNIQUE (slug);


--
-- Name: session session_pkey; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.session
    ADD CONSTRAINT session_pkey PRIMARY KEY (id);


--
-- Name: session session_token_unique; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.session
    ADD CONSTRAINT session_token_unique UNIQUE (token);


--
-- Name: user user_email_unique; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth."user"
    ADD CONSTRAINT user_email_unique UNIQUE (email);


--
-- Name: user user_pkey; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth."user"
    ADD CONSTRAINT user_pkey PRIMARY KEY (id);


--
-- Name: verification verification_pkey; Type: CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.verification
    ADD CONSTRAINT verification_pkey PRIMARY KEY (id);


--
-- Name: __drizzle_migrations __drizzle_migrations_pkey; Type: CONSTRAINT; Schema: drizzle; Owner: bookwise_migrator
--

ALTER TABLE ONLY drizzle.__drizzle_migrations
    ADD CONSTRAINT __drizzle_migrations_pkey PRIMARY KEY (id);


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: availability_override availability_override_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.availability_override
    ADD CONSTRAINT availability_override_pkey PRIMARY KEY (id);


--
-- Name: availability_rule availability_rule_no_overlap_excl; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.availability_rule
    ADD CONSTRAINT availability_rule_no_overlap_excl EXCLUDE USING gist (organization_id WITH =, resource_id WITH =, day_of_week WITH =, int4range(start_minute, end_minute, '[)'::text) WITH &&);


--
-- Name: availability_rule availability_rule_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.availability_rule
    ADD CONSTRAINT availability_rule_pkey PRIMARY KEY (id);


--
-- Name: billing_account billing_account_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.billing_account
    ADD CONSTRAINT billing_account_pkey PRIMARY KEY (organization_id);


--
-- Name: bookable_resource bookable_resource_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.bookable_resource
    ADD CONSTRAINT bookable_resource_pkey PRIMARY KEY (id);


--
-- Name: booking_note booking_note_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking_note
    ADD CONSTRAINT booking_note_pkey PRIMARY KEY (organization_id, booking_id);


--
-- Name: booking booking_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT booking_pkey PRIMARY KEY (id);


--
-- Name: booking_resource booking_resource_no_overlap_excl; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking_resource
    ADD CONSTRAINT booking_resource_no_overlap_excl EXCLUDE USING gist (organization_id WITH =, resource_id WITH =, tstzrange(reserved_starts_at, reserved_ends_at, '[)'::text) WITH &&) WHERE ((released_at IS NULL));


--
-- Name: booking_resource booking_resource_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking_resource
    ADD CONSTRAINT booking_resource_pkey PRIMARY KEY (organization_id, booking_id, resource_id);


--
-- Name: customer customer_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.customer
    ADD CONSTRAINT customer_pkey PRIMARY KEY (id);


--
-- Name: idempotency_record idempotency_record_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.idempotency_record
    ADD CONSTRAINT idempotency_record_pkey PRIMARY KEY (organization_id, key);


--
-- Name: invoice invoice_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT invoice_pkey PRIMARY KEY (id);


--
-- Name: organization_settings organization_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.organization_settings
    ADD CONSTRAINT organization_settings_pkey PRIMARY KEY (organization_id);


--
-- Name: service service_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.service
    ADD CONSTRAINT service_pkey PRIMARY KEY (id);


--
-- Name: service_resource service_resource_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.service_resource
    ADD CONSTRAINT service_resource_pkey PRIMARY KEY (organization_id, service_id, requirement_id, resource_id);


--
-- Name: service_resource_requirement service_resource_requirement_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.service_resource_requirement
    ADD CONSTRAINT service_resource_requirement_pkey PRIMARY KEY (id);


--
-- Name: stripe_event stripe_event_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.stripe_event
    ADD CONSTRAINT stripe_event_pkey PRIMARY KEY (stripe_event_id);


--
-- Name: subscription subscription_pkey; Type: CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.subscription
    ADD CONSTRAINT subscription_pkey PRIMARY KEY (id);


--
-- Name: account_userId_idx; Type: INDEX; Schema: auth; Owner: bookwise_migrator
--

CREATE INDEX "account_userId_idx" ON auth.account USING btree (user_id);


--
-- Name: invitation_email_idx; Type: INDEX; Schema: auth; Owner: bookwise_migrator
--

CREATE INDEX invitation_email_idx ON auth.invitation USING btree (email);


--
-- Name: invitation_organizationId_idx; Type: INDEX; Schema: auth; Owner: bookwise_migrator
--

CREATE INDEX "invitation_organizationId_idx" ON auth.invitation USING btree (organization_id);


--
-- Name: member_organizationId_idx; Type: INDEX; Schema: auth; Owner: bookwise_migrator
--

CREATE INDEX "member_organizationId_idx" ON auth.member USING btree (organization_id);


--
-- Name: member_userId_idx; Type: INDEX; Schema: auth; Owner: bookwise_migrator
--

CREATE INDEX "member_userId_idx" ON auth.member USING btree (user_id);


--
-- Name: session_userId_idx; Type: INDEX; Schema: auth; Owner: bookwise_migrator
--

CREATE INDEX "session_userId_idx" ON auth.session USING btree (user_id);


--
-- Name: verification_identifier_idx; Type: INDEX; Schema: auth; Owner: bookwise_migrator
--

CREATE INDEX verification_identifier_idx ON auth.verification USING btree (identifier);


--
-- Name: availability_override_resource_interval_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX availability_override_resource_interval_idx ON public.availability_override USING btree (organization_id, resource_id, starts_at, ends_at);


--
-- Name: availability_rule_resource_weekday_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX availability_rule_resource_weekday_idx ON public.availability_rule USING btree (organization_id, resource_id, day_of_week);


--
-- Name: billing_account_stripe_customer_id_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX billing_account_stripe_customer_id_unique ON public.billing_account USING btree (stripe_customer_id);


--
-- Name: bookable_resource_organization_id_id_type_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX bookable_resource_organization_id_id_type_unique ON public.bookable_resource USING btree (organization_id, id, type);


--
-- Name: bookable_resource_organization_id_id_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX bookable_resource_organization_id_id_unique ON public.bookable_resource USING btree (organization_id, id);


--
-- Name: bookable_resource_organization_name_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX bookable_resource_organization_name_unique ON public.bookable_resource USING btree (organization_id, name);


--
-- Name: bookable_resource_organization_type_active_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX bookable_resource_organization_type_active_idx ON public.bookable_resource USING btree (organization_id, type, is_active);


--
-- Name: booking_customer_start_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX booking_customer_start_idx ON public.booking USING btree (organization_id, customer_id, starts_at);


--
-- Name: booking_organization_id_id_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX booking_organization_id_id_unique ON public.booking USING btree (organization_id, id);


--
-- Name: booking_organization_id_service_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX booking_organization_id_service_unique ON public.booking USING btree (organization_id, id, service_id);


--
-- Name: booking_organization_start_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX booking_organization_start_idx ON public.booking USING btree (organization_id, starts_at);


--
-- Name: booking_resource_booking_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX booking_resource_booking_idx ON public.booking_resource USING btree (organization_id, booking_id);


--
-- Name: booking_resource_resource_start_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX booking_resource_resource_start_idx ON public.booking_resource USING btree (organization_id, resource_id, reserved_starts_at);


--
-- Name: booking_status_start_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX booking_status_start_idx ON public.booking USING btree (organization_id, status, starts_at);


--
-- Name: customer_organization_email_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX customer_organization_email_unique ON public.customer USING btree (organization_id, email);


--
-- Name: customer_organization_id_id_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX customer_organization_id_id_unique ON public.customer USING btree (organization_id, id);


--
-- Name: customer_organization_name_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX customer_organization_name_idx ON public.customer USING btree (organization_id, name);


--
-- Name: customer_organization_phone_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX customer_organization_phone_idx ON public.customer USING btree (organization_id, phone);


--
-- Name: idempotency_record_expires_at_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX idempotency_record_expires_at_idx ON public.idempotency_record USING btree (expires_at);


--
-- Name: invoice_organization_issued_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX invoice_organization_issued_idx ON public.invoice USING btree (organization_id, issued_at);


--
-- Name: invoice_organization_status_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX invoice_organization_status_idx ON public.invoice USING btree (organization_id, status);


--
-- Name: invoice_stripe_invoice_id_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX invoice_stripe_invoice_id_unique ON public.invoice USING btree (stripe_invoice_id);


--
-- Name: service_organization_active_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX service_organization_active_idx ON public.service USING btree (organization_id, is_active);


--
-- Name: service_organization_id_id_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX service_organization_id_id_unique ON public.service USING btree (organization_id, id);


--
-- Name: service_organization_name_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX service_organization_name_idx ON public.service USING btree (organization_id, name);


--
-- Name: service_organization_slug_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX service_organization_slug_unique ON public.service USING btree (organization_id, slug);


--
-- Name: service_resource_organization_resource_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX service_resource_organization_resource_idx ON public.service_resource USING btree (organization_id, resource_id);


--
-- Name: service_resource_requirement_identity_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX service_resource_requirement_identity_unique ON public.service_resource_requirement USING btree (organization_id, service_id, id, resource_type);


--
-- Name: service_resource_requirement_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX service_resource_requirement_idx ON public.service_resource USING btree (organization_id, service_id, requirement_id);


--
-- Name: service_resource_requirement_service_active_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX service_resource_requirement_service_active_idx ON public.service_resource_requirement USING btree (organization_id, service_id, is_active);


--
-- Name: stripe_event_type_received_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX stripe_event_type_received_idx ON public.stripe_event USING btree (type, received_at);


--
-- Name: subscription_organization_id_id_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX subscription_organization_id_id_unique ON public.subscription USING btree (organization_id, id);


--
-- Name: subscription_organization_status_idx; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE INDEX subscription_organization_status_idx ON public.subscription USING btree (organization_id, status);


--
-- Name: subscription_stripe_subscription_id_unique; Type: INDEX; Schema: public; Owner: bookwise_migrator
--

CREATE UNIQUE INDEX subscription_stripe_subscription_id_unique ON public.subscription USING btree (stripe_subscription_id);


--
-- Name: booking_resource booking_resource_set_initial_release; Type: TRIGGER; Schema: public; Owner: bookwise_migrator
--

CREATE TRIGGER booking_resource_set_initial_release BEFORE INSERT ON public.booking_resource FOR EACH ROW EXECUTE FUNCTION public.set_booking_resource_initial_release();


--
-- Name: booking booking_sync_resource_release; Type: TRIGGER; Schema: public; Owner: bookwise_migrator
--

CREATE TRIGGER booking_sync_resource_release AFTER UPDATE OF status, starts_at, ends_at ON public.booking FOR EACH ROW WHEN (((old.status IS DISTINCT FROM new.status) OR (old.starts_at IS DISTINCT FROM new.starts_at) OR (old.ends_at IS DISTINCT FROM new.ends_at))) EXECUTE FUNCTION public.sync_booking_resource_release();


--
-- Name: account account_user_id_user_id_fk; Type: FK CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.account
    ADD CONSTRAINT account_user_id_user_id_fk FOREIGN KEY (user_id) REFERENCES auth."user"(id) ON DELETE CASCADE;


--
-- Name: invitation invitation_inviter_id_user_id_fk; Type: FK CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.invitation
    ADD CONSTRAINT invitation_inviter_id_user_id_fk FOREIGN KEY (inviter_id) REFERENCES auth."user"(id) ON DELETE CASCADE;


--
-- Name: invitation invitation_organization_id_organization_id_fk; Type: FK CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.invitation
    ADD CONSTRAINT invitation_organization_id_organization_id_fk FOREIGN KEY (organization_id) REFERENCES auth.organization(id) ON DELETE CASCADE;


--
-- Name: member member_organization_id_organization_id_fk; Type: FK CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.member
    ADD CONSTRAINT member_organization_id_organization_id_fk FOREIGN KEY (organization_id) REFERENCES auth.organization(id) ON DELETE CASCADE;


--
-- Name: member member_user_id_user_id_fk; Type: FK CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.member
    ADD CONSTRAINT member_user_id_user_id_fk FOREIGN KEY (user_id) REFERENCES auth."user"(id) ON DELETE CASCADE;


--
-- Name: session session_user_id_user_id_fk; Type: FK CONSTRAINT; Schema: auth; Owner: bookwise_migrator
--

ALTER TABLE ONLY auth.session
    ADD CONSTRAINT session_user_id_user_id_fk FOREIGN KEY (user_id) REFERENCES auth."user"(id) ON DELETE CASCADE;


--
-- Name: availability_override availability_override_organization_id_resource_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.availability_override
    ADD CONSTRAINT availability_override_organization_id_resource_id_fkey FOREIGN KEY (organization_id, resource_id) REFERENCES public.bookable_resource(organization_id, id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: availability_rule availability_rule_organization_id_resource_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.availability_rule
    ADD CONSTRAINT availability_rule_organization_id_resource_id_fkey FOREIGN KEY (organization_id, resource_id) REFERENCES public.bookable_resource(organization_id, id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: billing_account billing_account_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.billing_account
    ADD CONSTRAINT billing_account_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES auth.organization(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: bookable_resource bookable_resource_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.bookable_resource
    ADD CONSTRAINT bookable_resource_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES auth.organization(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: booking_note booking_note_organization_id_booking_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking_note
    ADD CONSTRAINT booking_note_organization_id_booking_id_fkey FOREIGN KEY (organization_id, booking_id) REFERENCES public.booking(organization_id, id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: booking_note booking_note_updated_by_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking_note
    ADD CONSTRAINT booking_note_updated_by_id_fkey FOREIGN KEY (updated_by_id) REFERENCES auth."user"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: booking booking_organization_id_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT booking_organization_id_customer_id_fkey FOREIGN KEY (organization_id, customer_id) REFERENCES public.customer(organization_id, id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: booking booking_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT booking_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES auth.organization(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: booking booking_organization_id_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT booking_organization_id_service_id_fkey FOREIGN KEY (organization_id, service_id) REFERENCES public.service(organization_id, id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: booking_resource booking_resource_organization_id_booking_id_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking_resource
    ADD CONSTRAINT booking_resource_organization_id_booking_id_service_id_fkey FOREIGN KEY (organization_id, booking_id, service_id) REFERENCES public.booking(organization_id, id, service_id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: booking_resource booking_resource_organization_id_resource_id_resource_type_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking_resource
    ADD CONSTRAINT booking_resource_organization_id_resource_id_resource_type_fkey FOREIGN KEY (organization_id, resource_id, resource_type) REFERENCES public.bookable_resource(organization_id, id, type) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: booking_resource booking_resource_organization_id_service_id_requirement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.booking_resource
    ADD CONSTRAINT booking_resource_organization_id_service_id_requirement_id_fkey FOREIGN KEY (organization_id, service_id, requirement_id, resource_id) REFERENCES public.service_resource(organization_id, service_id, requirement_id, resource_id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: customer customer_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.customer
    ADD CONSTRAINT customer_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES auth.organization(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: idempotency_record idempotency_record_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.idempotency_record
    ADD CONSTRAINT idempotency_record_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES auth.organization(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: invoice invoice_organization_id_subscription_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT invoice_organization_id_subscription_id_fkey FOREIGN KEY (organization_id, subscription_id) REFERENCES public.subscription(organization_id, id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: organization_settings organization_settings_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.organization_settings
    ADD CONSTRAINT organization_settings_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES auth.organization(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: service service_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.service
    ADD CONSTRAINT service_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES auth.organization(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: service_resource service_resource_organization_id_resource_id_resource_type_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.service_resource
    ADD CONSTRAINT service_resource_organization_id_resource_id_resource_type_fkey FOREIGN KEY (organization_id, resource_id, resource_type) REFERENCES public.bookable_resource(organization_id, id, type) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: service_resource service_resource_organization_id_service_id_requirement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.service_resource
    ADD CONSTRAINT service_resource_organization_id_service_id_requirement_id_fkey FOREIGN KEY (organization_id, service_id, requirement_id, resource_type) REFERENCES public.service_resource_requirement(organization_id, service_id, id, resource_type) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: service_resource_requirement service_resource_requirement_organization_id_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.service_resource_requirement
    ADD CONSTRAINT service_resource_requirement_organization_id_service_id_fkey FOREIGN KEY (organization_id, service_id) REFERENCES public.service(organization_id, id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: subscription subscription_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE ONLY public.subscription
    ADD CONSTRAINT subscription_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.billing_account(organization_id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: availability_override; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.availability_override ENABLE ROW LEVEL SECURITY;

--
-- Name: availability_rule; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.availability_rule ENABLE ROW LEVEL SECURITY;

--
-- Name: billing_account; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.billing_account ENABLE ROW LEVEL SECURITY;

--
-- Name: bookable_resource; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.bookable_resource ENABLE ROW LEVEL SECURITY;

--
-- Name: booking; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.booking ENABLE ROW LEVEL SECURITY;

--
-- Name: booking_note; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.booking_note ENABLE ROW LEVEL SECURITY;

--
-- Name: booking_resource; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.booking_resource ENABLE ROW LEVEL SECURITY;

--
-- Name: customer; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.customer ENABLE ROW LEVEL SECURITY;

--
-- Name: idempotency_record; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.idempotency_record ENABLE ROW LEVEL SECURITY;

--
-- Name: invoice; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.invoice ENABLE ROW LEVEL SECURITY;

--
-- Name: availability_override migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.availability_override TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: availability_rule migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.availability_rule TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: billing_account migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.billing_account TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: bookable_resource migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.bookable_resource TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: booking migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.booking TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: booking_note migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.booking_note TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: booking_resource migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.booking_resource TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: customer migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.customer TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: idempotency_record migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.idempotency_record TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: invoice migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.invoice TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: organization_settings migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.organization_settings TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: service migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.service TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: service_resource migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.service_resource TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: service_resource_requirement migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.service_resource_requirement TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: stripe_event migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.stripe_event TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: subscription migration_role_access; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY migration_role_access ON public.subscription TO bookwise_migrator USING (true) WITH CHECK (true);


--
-- Name: organization_settings; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: service; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.service ENABLE ROW LEVEL SECURITY;

--
-- Name: service_resource; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.service_resource ENABLE ROW LEVEL SECURITY;

--
-- Name: service_resource_requirement; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.service_resource_requirement ENABLE ROW LEVEL SECURITY;

--
-- Name: stripe_event; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.stripe_event ENABLE ROW LEVEL SECURITY;

--
-- Name: subscription; Type: ROW SECURITY; Schema: public; Owner: bookwise_migrator
--

ALTER TABLE public.subscription ENABLE ROW LEVEL SECURITY;

--
-- Name: availability_override tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.availability_override TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: availability_rule tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.availability_rule TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: billing_account tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.billing_account TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: bookable_resource tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.bookable_resource TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: booking tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.booking TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: booking_note tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.booking_note TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: booking_resource tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.booking_resource TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: customer tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.customer TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: idempotency_record tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.idempotency_record TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: invoice tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.invoice TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: organization_settings tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.organization_settings TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: service tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.service TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: service_resource tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.service_resource TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: service_resource_requirement tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.service_resource_requirement TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: subscription tenant_isolation; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY tenant_isolation ON public.subscription TO bookwise_app USING ((organization_id = current_setting('app.current_organization_id'::text, true))) WITH CHECK ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: stripe_event webhook_event_insert_only; Type: POLICY; Schema: public; Owner: bookwise_migrator
--

CREATE POLICY webhook_event_insert_only ON public.stripe_event FOR INSERT TO bookwise_app WITH CHECK (true);


--
-- Name: SCHEMA auth; Type: ACL; Schema: -; Owner: bookwise_migrator
--

GRANT USAGE ON SCHEMA auth TO bookwise_app;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--

REVOKE USAGE ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO bookwise_migrator;
GRANT USAGE ON SCHEMA public TO bookwise_app;


--
-- Name: TYPE booking_status; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT ALL ON TYPE public.booking_status TO bookwise_app;


--
-- Name: TYPE resource_type; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT ALL ON TYPE public.resource_type TO bookwise_app;


--
-- Name: FUNCTION set_booking_resource_initial_release(); Type: ACL; Schema: public; Owner: bookwise_migrator
--

REVOKE ALL ON FUNCTION public.set_booking_resource_initial_release() FROM PUBLIC;


--
-- Name: FUNCTION sync_booking_resource_release(); Type: ACL; Schema: public; Owner: bookwise_migrator
--

REVOKE ALL ON FUNCTION public.sync_booking_resource_release() FROM PUBLIC;


--
-- Name: TABLE account; Type: ACL; Schema: auth; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.account TO bookwise_app;


--
-- Name: TABLE invitation; Type: ACL; Schema: auth; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.invitation TO bookwise_app;


--
-- Name: TABLE member; Type: ACL; Schema: auth; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.member TO bookwise_app;


--
-- Name: TABLE organization; Type: ACL; Schema: auth; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.organization TO bookwise_app;


--
-- Name: TABLE session; Type: ACL; Schema: auth; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.session TO bookwise_app;


--
-- Name: TABLE "user"; Type: ACL; Schema: auth; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth."user" TO bookwise_app;


--
-- Name: TABLE verification; Type: ACL; Schema: auth; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE auth.verification TO bookwise_app;


--
-- Name: TABLE availability_override; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.availability_override TO bookwise_app;


--
-- Name: TABLE availability_rule; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.availability_rule TO bookwise_app;


--
-- Name: TABLE billing_account; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.billing_account TO bookwise_app;


--
-- Name: TABLE bookable_resource; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.bookable_resource TO bookwise_app;


--
-- Name: TABLE booking; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.booking TO bookwise_app;


--
-- Name: TABLE booking_note; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.booking_note TO bookwise_app;


--
-- Name: TABLE booking_resource; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT ON TABLE public.booking_resource TO bookwise_app;


--
-- Name: TABLE customer; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.customer TO bookwise_app;


--
-- Name: TABLE idempotency_record; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.idempotency_record TO bookwise_app;


--
-- Name: TABLE invoice; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.invoice TO bookwise_app;


--
-- Name: TABLE organization_settings; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.organization_settings TO bookwise_app;


--
-- Name: TABLE service; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.service TO bookwise_app;


--
-- Name: TABLE service_resource; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.service_resource TO bookwise_app;


--
-- Name: TABLE service_resource_requirement; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.service_resource_requirement TO bookwise_app;


--
-- Name: TABLE stripe_event; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT INSERT ON TABLE public.stripe_event TO bookwise_app;


--
-- Name: TABLE subscription; Type: ACL; Schema: public; Owner: bookwise_migrator
--

GRANT SELECT,INSERT,UPDATE ON TABLE public.subscription TO bookwise_app;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: auth; Owner: bookwise_migrator
--

ALTER DEFAULT PRIVILEGES FOR ROLE bookwise_migrator IN SCHEMA auth GRANT SELECT,USAGE ON SEQUENCES TO bookwise_app;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: auth; Owner: bookwise_migrator
--

ALTER DEFAULT PRIVILEGES FOR ROLE bookwise_migrator IN SCHEMA auth GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO bookwise_app;


--
-- PostgreSQL database dump complete
--


