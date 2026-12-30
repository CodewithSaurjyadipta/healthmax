-- =============================================================================
-- 0012: Phase 6.1 — Diagnostic Booking Security, Rate Limiting & Idempotency
-- =============================================================================
-- 1. Revokes direct anon/authenticated execution of create_guest_diagnostic_booking
-- 2. Adds persistent idempotency table (guest_booking_idempotency)
-- 3. Adds persistent privacy-preserving rate-limit table (guest_booking_rate_limits)
-- 4. Adds atomic rate-limit RPC + idempotent booking RPC v2 (service_role ONLY)
-- =============================================================================

-- 1. Revoke direct execution of legacy Phase 6 RPC from PUBLIC/anon/authenticated
REVOKE ALL ON FUNCTION public.create_guest_diagnostic_booking(
  uuid, uuid, public.collection_mode, text, text, text, date, text, text, text, uuid[], uuid[]
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_guest_diagnostic_booking(
  uuid, uuid, public.collection_mode, text, text, text, date, text, text, text, uuid[], uuid[]
) TO service_role;

-- 2. Persistent Idempotency Table (service_role only via RLS)
CREATE TABLE public.guest_booking_idempotency (
  idempotency_key uuid PRIMARY KEY,
  request_hash text NOT NULL,
  booking_id uuid NOT NULL REFERENCES public.diagnostic_bookings (id) ON DELETE CASCADE,
  response_payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  expires_at timestamptz NOT NULL DEFAULT (timezone('utc', now()) + interval '24 hours')
);

CREATE INDEX idx_guest_booking_idempotency_expires
  ON public.guest_booking_idempotency (expires_at);

ALTER TABLE public.guest_booking_idempotency ENABLE ROW LEVEL SECURITY;

-- 3. Persistent Rate-Limit Table (keyed SHA-256 hashes only — never raw IPs/phones)
CREATE TABLE public.guest_booking_rate_limits (
  bucket_key text PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  request_count integer NOT NULL DEFAULT 1 CHECK (request_count >= 0),
  expires_at timestamptz NOT NULL
);

CREATE INDEX idx_guest_booking_rate_limits_expires
  ON public.guest_booking_rate_limits (expires_at);

ALTER TABLE public.guest_booking_rate_limits ENABLE ROW LEVEL SECURITY;

-- 4. Atomic PostgreSQL Rate-Limit RPC (service_role only)
CREATE OR REPLACE FUNCTION public.check_and_increment_booking_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := timezone('utc', now());
  v_row public.guest_booking_rate_limits;
BEGIN
  IF p_bucket_key IS NULL OR char_length(p_bucket_key) < 8 OR p_limit <= 0 OR p_window_seconds <= 0 THEN
    RAISE EXCEPTION 'Invalid rate limit parameters' USING ERRCODE = '22023';
  END IF;

  -- Periodic lightweight cleanup of expired buckets
  DELETE FROM public.guest_booking_rate_limits
  WHERE expires_at < v_now;

  -- Advisory lock scoped to bucket_key for race-free upsert
  PERFORM pg_advisory_xact_lock(hashtext('hm_rl:' || p_bucket_key));

  SELECT * INTO v_row
  FROM public.guest_booking_rate_limits
  WHERE bucket_key = p_bucket_key
  FOR UPDATE;

  IF NOT FOUND OR v_row.expires_at <= v_now THEN
    INSERT INTO public.guest_booking_rate_limits (bucket_key, window_started_at, request_count, expires_at)
    VALUES (p_bucket_key, v_now, 1, v_now + make_interval(secs => p_window_seconds))
    ON CONFLICT (bucket_key) DO UPDATE SET
      window_started_at = v_now,
      request_count = 1,
      expires_at = v_now + make_interval(secs => p_window_seconds);
    RETURN true;
  END IF;

  IF v_row.request_count >= p_limit THEN
    RETURN false;
  END IF;

  UPDATE public.guest_booking_rate_limits
  SET request_count = request_count + 1
  WHERE bucket_key = p_bucket_key;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.check_and_increment_booking_rate_limit(text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_increment_booking_rate_limit(text, integer, integer)
  TO service_role;

-- 5. Hardened Idempotent Guest Diagnostic Booking RPC v2 (service_role only)
CREATE OR REPLACE FUNCTION public.create_guest_diagnostic_booking_v2(
  p_idempotency_key uuid,
  p_branch_id uuid,
  p_collection_slot_id uuid,
  p_collection_mode public.collection_mode,
  p_full_name text,
  p_phone text,
  p_email text DEFAULT NULL,
  p_date_of_birth date DEFAULT NULL,
  p_gender text DEFAULT NULL,
  p_home_address text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_test_ids uuid[] DEFAULT '{}',
  p_package_ids uuid[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_name text := trim(COALESCE(p_full_name, ''));
  v_clean_phone text := regexp_replace(trim(COALESCE(p_phone, '')), '[\s-]', '', 'g');
  v_clean_email text := NULLIF(lower(trim(COALESCE(p_email, ''))), '');
  v_clean_home_address text := NULLIF(trim(COALESCE(p_home_address, '')), '');
  v_clean_notes text := NULLIF(trim(COALESCE(p_notes, '')), '');
  v_sorted_test_ids uuid[];
  v_sorted_pkg_ids uuid[];
  v_request_hash text;
  v_existing public.guest_booking_idempotency;
  v_branch record;
  v_slot public.collection_slots;
  v_valid_tests int := 0;
  v_valid_pkgs int := 0;
  v_test_subtotal numeric(12, 2) := 0;
  v_pkg_subtotal numeric(12, 2) := 0;
  v_total numeric(12, 2) := 0;
  v_patient_id uuid;
  v_booking public.diagnostic_bookings;
  v_items jsonb := '[]'::jsonb;
  v_response jsonb;
  v_now_local_date date;
BEGIN
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency key is required.' USING ERRCODE = '22023';
  END IF;

  -- Serialize simultaneous identical requests on this idempotency key
  PERFORM pg_advisory_xact_lock(hashtext('hm_idem:' || p_idempotency_key::text));

  -- Canonicalize sorted ID lists for deterministic hashing
  SELECT COALESCE(array_agg(DISTINCT id ORDER BY id), '{}'::uuid[]) INTO v_sorted_test_ids
  FROM unnest(COALESCE(p_test_ids, '{}'::uuid[])) AS id;

  SELECT COALESCE(array_agg(DISTINCT id ORDER BY id), '{}'::uuid[]) INTO v_sorted_pkg_ids
  FROM unnest(COALESCE(p_package_ids, '{}'::uuid[])) AS id;

  v_request_hash := encode(
    extensions.digest(
      jsonb_build_object(
        'branch_id', p_branch_id,
        'slot_id', p_collection_slot_id,
        'mode', p_collection_mode,
        'full_name', v_clean_name,
        'phone', v_clean_phone,
        'email', v_clean_email,
        'dob', p_date_of_birth,
        'gender', p_gender,
        'home_address', v_clean_home_address,
        'notes', v_clean_notes,
        'test_ids', v_sorted_test_ids,
        'package_ids', v_sorted_pkg_ids
      )::text,
      'sha256'
    ),
    'hex'
  );

  -- Check existing idempotency record
  SELECT * INTO v_existing
  FROM public.guest_booking_idempotency
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.request_hash <> v_request_hash THEN
      RAISE EXCEPTION 'Idempotency key reused with a different booking payload.'
        USING ERRCODE = '22023';
    END IF;
    RETURN v_existing.response_payload;
  END IF;

  -- Input validation
  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 120 THEN
    RAISE EXCEPTION 'Please provide a valid full name.' USING ERRCODE = '22023';
  END IF;

  IF v_clean_phone !~ '^(?:\+91)?[6-9]\d{9}$' THEN
    RAISE EXCEPTION 'Please provide a valid 10-digit Indian mobile number.' USING ERRCODE = '22023';
  END IF;

  IF v_clean_email IS NOT NULL AND v_clean_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Please provide a valid email address.' USING ERRCODE = '22023';
  END IF;

  IF p_gender IS NOT NULL AND p_gender NOT IN ('male', 'female', 'other', 'prefer_not_to_say') THEN
    RAISE EXCEPTION 'Invalid gender selection.' USING ERRCODE = '22023';
  END IF;

  IF p_collection_mode = 'home_collection' AND v_clean_home_address IS NULL THEN
    RAISE EXCEPTION 'Home collection address is required.' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(array_length(v_sorted_test_ids, 1), 0) = 0
     AND COALESCE(array_length(v_sorted_pkg_ids, 1), 0) = 0 THEN
    RAISE EXCEPTION 'Select at least one diagnostic test or health package.' USING ERRCODE = '22023';
  END IF;

  -- Validate branch
  SELECT id, name, timezone INTO v_branch
  FROM public.branches
  WHERE id = p_branch_id AND is_active = true AND is_published = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected branch is unavailable.' USING ERRCODE = 'P0002';
  END IF;

  v_now_local_date := (timezone(v_branch.timezone, now()))::date;

  -- Validate tests & compute authoritative DB price
  IF COALESCE(array_length(v_sorted_test_ids, 1), 0) > 0 THEN
    SELECT count(*), COALESCE(SUM(dt.price_inr), 0)
      INTO v_valid_tests, v_test_subtotal
    FROM public.diagnostic_tests dt
    WHERE dt.id = ANY(v_sorted_test_ids)
      AND dt.is_active = true
      AND dt.is_published = true;

    IF v_valid_tests <> array_length(v_sorted_test_ids, 1) THEN
      RAISE EXCEPTION 'One or more selected diagnostic tests are unavailable.' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  -- Validate packages & compute authoritative DB price
  IF COALESCE(array_length(v_sorted_pkg_ids, 1), 0) > 0 THEN
    SELECT count(*), COALESCE(SUM(hp.price_inr), 0)
      INTO v_valid_pkgs, v_pkg_subtotal
    FROM public.health_packages hp
    WHERE hp.id = ANY(v_sorted_pkg_ids)
      AND hp.is_active = true
      AND hp.is_published = true;

    IF v_valid_pkgs <> array_length(v_sorted_pkg_ids, 1) THEN
      RAISE EXCEPTION 'One or more selected health packages are unavailable.' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  v_total := v_test_subtotal + v_pkg_subtotal;

  -- Lock collection slot atomically
  SELECT * INTO v_slot
  FROM public.collection_slots cs
  WHERE cs.id = p_collection_slot_id
    AND cs.branch_id = p_branch_id
    AND cs.collection_mode = p_collection_mode
    AND cs.is_active = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected collection slot is unavailable.' USING ERRCODE = 'P0002';
  END IF;

  IF v_slot.slot_date < v_now_local_date THEN
    RAISE EXCEPTION 'Selected collection slot has expired.' USING ERRCODE = '22023';
  END IF;

  IF (v_slot.reserved_count + v_slot.confirmed_count) >= v_slot.capacity THEN
    RAISE EXCEPTION 'Selected collection slot is fully booked.' USING ERRCODE = '23P01';
  END IF;

  UPDATE public.collection_slots
  SET confirmed_count = confirmed_count + 1
  WHERE id = v_slot.id;

  INSERT INTO public.patients (full_name, phone, email, date_of_birth, gender, address_line)
  VALUES (v_clean_name, v_clean_phone, v_clean_email, p_date_of_birth, p_gender, v_clean_home_address)
  RETURNING id INTO v_patient_id;

  INSERT INTO public.diagnostic_bookings (
    branch_id,
    patient_id,
    collection_slot_id,
    collection_mode,
    home_collection_address,
    status,
    payment_status,
    subtotal_amount,
    discount_amount,
    total_amount,
    currency,
    notes
  ) VALUES (
    p_branch_id,
    v_patient_id,
    v_slot.id,
    p_collection_mode,
    v_clean_home_address,
    'confirmed'::public.diagnostic_booking_status,
    'pay_at_centre'::public.payment_state,
    v_total,
    0,
    v_total,
    'INR',
    v_clean_notes
  )
  RETURNING * INTO v_booking;

  IF COALESCE(array_length(v_sorted_test_ids, 1), 0) > 0 THEN
    INSERT INTO public.diagnostic_booking_items (
      diagnostic_booking_id, item_type, diagnostic_test_id,
      item_name_snapshot, item_code_snapshot, unit_price_inr, quantity, discount_amount, line_total_inr
    )
    SELECT v_booking.id, 'diagnostic_test', dt.id, dt.name, dt.code, dt.price_inr, 1, 0, dt.price_inr
    FROM public.diagnostic_tests dt
    WHERE dt.id = ANY(v_sorted_test_ids) AND dt.is_active = true AND dt.is_published = true;
  END IF;

  IF COALESCE(array_length(v_sorted_pkg_ids, 1), 0) > 0 THEN
    INSERT INTO public.diagnostic_booking_items (
      diagnostic_booking_id, item_type, health_package_id,
      item_name_snapshot, item_code_snapshot, unit_price_inr, quantity, discount_amount, line_total_inr
    )
    SELECT v_booking.id, 'health_package', hp.id, hp.name, hp.code, hp.price_inr, 1, 0, hp.price_inr
    FROM public.health_packages hp
    WHERE hp.id = ANY(v_sorted_pkg_ids) AND hp.is_active = true AND hp.is_published = true;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object('name', i.item_name_snapshot, 'type', i.item_type, 'unit_price_inr', i.unit_price_inr)
      ORDER BY i.item_name_snapshot
    ),
    '[]'::jsonb
  ) INTO v_items
  FROM public.diagnostic_booking_items i
  WHERE i.diagnostic_booking_id = v_booking.id;

  v_response := jsonb_build_object(
    'booking_ref', v_booking.booking_ref,
    'status', v_booking.status,
    'payment_status', v_booking.payment_status,
    'branch_name', v_branch.name,
    'collection_mode', v_booking.collection_mode,
    'slot_date', v_slot.slot_date,
    'start_time', to_char(v_slot.start_time, 'HH24:MI'),
    'end_time', to_char(v_slot.end_time, 'HH24:MI'),
    'patient_name', v_clean_name,
    'patient_phone_masked', repeat('*', GREATEST(char_length(v_clean_phone) - 4, 0)) || right(v_clean_phone, 4),
    'total_amount', v_booking.total_amount,
    'currency', v_booking.currency,
    'items', v_items
  );

  -- Persist idempotency record inside the SAME transaction
  INSERT INTO public.guest_booking_idempotency (
    idempotency_key, request_hash, booking_id, response_payload
  ) VALUES (
    p_idempotency_key, v_request_hash, v_booking.id, v_response
  );

  RETURN v_response;
END;
$$;

REVOKE ALL ON FUNCTION public.create_guest_diagnostic_booking_v2(
  uuid, uuid, uuid, public.collection_mode, text, text, text, date, text, text, text, uuid[], uuid[]
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_guest_diagnostic_booking_v2(
  uuid, uuid, uuid, public.collection_mode, text, text, text, date, text, text, text, uuid[], uuid[]
) TO service_role;
