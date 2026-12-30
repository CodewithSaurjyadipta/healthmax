-- =============================================================================
-- 0011: Hardened Guest Diagnostic Booking RPC (No Patient Login Required)
-- =============================================================================
-- Allows anonymous/guest patients to submit a diagnostic booking request
-- safely without granting anon SELECT/INSERT access to patients,
-- diagnostic_bookings, or diagnostic_booking_items.
--
-- Security guarantees:
-- 1. Rejects nonexistent, inactive, or unpublished tests/packages.
-- 2. Calculates all prices strictly from database rows (INR).
-- 3. Locks collection_slots row with SELECT ... FOR UPDATE to prevent overbooking.
-- 4. Stores booking in unpaid ('pay_at_centre') state — never marks as paid.
-- 5. Returns ONLY a minimized non-enumerable confirmation payload.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_guest_diagnostic_booking(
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
  v_clean_phone text := trim(COALESCE(p_phone, ''));
  v_clean_email text := NULLIF(trim(COALESCE(p_email, '')), '');
  v_clean_home_address text := NULLIF(trim(COALESCE(p_home_address, '')), '');
  v_clean_notes text := NULLIF(trim(COALESCE(p_notes, '')), '');
  v_unique_test_ids uuid[];
  v_unique_pkg_ids uuid[];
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
  v_now_local_date date;
BEGIN
  -- 1. Input validation
  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 120 THEN
    RAISE EXCEPTION 'Please provide a valid full name.' USING ERRCODE = '22023';
  END IF;

  IF v_clean_phone !~ '^(?:\+91[\s-]?)?[6-9]\d{9}$' THEN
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

  -- Deduplicate incoming IDs
  SELECT COALESCE(array_agg(DISTINCT id), '{}'::uuid[]) INTO v_unique_test_ids
  FROM unnest(COALESCE(p_test_ids, '{}'::uuid[])) AS id;

  SELECT COALESCE(array_agg(DISTINCT id), '{}'::uuid[]) INTO v_unique_pkg_ids
  FROM unnest(COALESCE(p_package_ids, '{}'::uuid[])) AS id;

  IF COALESCE(array_length(v_unique_test_ids, 1), 0) = 0
     AND COALESCE(array_length(v_unique_pkg_ids, 1), 0) = 0 THEN
    RAISE EXCEPTION 'Select at least one diagnostic test or health package.' USING ERRCODE = '22023';
  END IF;

  -- 2. Validate branch is active and published
  SELECT id, name, timezone INTO v_branch
  FROM public.branches
  WHERE id = p_branch_id
    AND is_active = true
    AND is_published = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected branch is unavailable.' USING ERRCODE = 'P0002';
  END IF;

  v_now_local_date := (timezone(v_branch.timezone, now()))::date;

  -- 3. Validate all requested tests are active & published (never trust client IDs/prices)
  IF COALESCE(array_length(v_unique_test_ids, 1), 0) > 0 THEN
    SELECT count(*), COALESCE(SUM(dt.price_inr), 0)
      INTO v_valid_tests, v_test_subtotal
    FROM public.diagnostic_tests dt
    WHERE dt.id = ANY(v_unique_test_ids)
      AND dt.is_active = true
      AND dt.is_published = true;

    IF v_valid_tests <> array_length(v_unique_test_ids, 1) THEN
      RAISE EXCEPTION 'One or more selected diagnostic tests are unavailable.' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  -- 4. Validate all requested packages are active & published
  IF COALESCE(array_length(v_unique_pkg_ids, 1), 0) > 0 THEN
    SELECT count(*), COALESCE(SUM(hp.price_inr), 0)
      INTO v_valid_pkgs, v_pkg_subtotal
    FROM public.health_packages hp
    WHERE hp.id = ANY(v_unique_pkg_ids)
      AND hp.is_active = true
      AND hp.is_published = true;

    IF v_valid_pkgs <> array_length(v_unique_pkg_ids, 1) THEN
      RAISE EXCEPTION 'One or more selected health packages are unavailable.' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  v_total := v_test_subtotal + v_pkg_subtotal;

  -- 5. Atomically lock collection slot and verify capacity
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

  -- 6. Increment reserved/confirmed capacity atomically
  UPDATE public.collection_slots
  SET confirmed_count = confirmed_count + 1
  WHERE id = v_slot.id;

  -- 7. Create guest patient record (profile_id NULL — no auth account)
  INSERT INTO public.patients (
    full_name,
    phone,
    email,
    date_of_birth,
    gender,
    address_line
  ) VALUES (
    v_clean_name,
    v_clean_phone,
    v_clean_email,
    p_date_of_birth,
    p_gender,
    v_clean_home_address
  )
  RETURNING id INTO v_patient_id;

  -- 8. Create diagnostic booking (unpaid / pay_at_centre; awaiting admin confirmation)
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

  -- 9. Snapshot diagnostic test line items
  IF COALESCE(array_length(v_unique_test_ids, 1), 0) > 0 THEN
    INSERT INTO public.diagnostic_booking_items (
      diagnostic_booking_id,
      item_type,
      diagnostic_test_id,
      item_name_snapshot,
      item_code_snapshot,
      unit_price_inr,
      quantity,
      discount_amount,
      line_total_inr
    )
    SELECT
      v_booking.id,
      'diagnostic_test',
      dt.id,
      dt.name,
      dt.code,
      dt.price_inr,
      1,
      0,
      dt.price_inr
    FROM public.diagnostic_tests dt
    WHERE dt.id = ANY(v_unique_test_ids)
      AND dt.is_active = true
      AND dt.is_published = true;
  END IF;

  -- 10. Snapshot health package line items
  IF COALESCE(array_length(v_unique_pkg_ids, 1), 0) > 0 THEN
    INSERT INTO public.diagnostic_booking_items (
      diagnostic_booking_id,
      item_type,
      health_package_id,
      item_name_snapshot,
      item_code_snapshot,
      unit_price_inr,
      quantity,
      discount_amount,
      line_total_inr
    )
    SELECT
      v_booking.id,
      'health_package',
      hp.id,
      hp.name,
      hp.code,
      hp.price_inr,
      1,
      0,
      hp.price_inr
    FROM public.health_packages hp
    WHERE hp.id = ANY(v_unique_pkg_ids)
      AND hp.is_active = true
      AND hp.is_published = true;
  END IF;

  -- Collect minimized confirmation items
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'name', i.item_name_snapshot,
        'type', i.item_type,
        'unit_price_inr', i.unit_price_inr
      )
      ORDER BY i.item_name_snapshot
    ),
    '[]'::jsonb
  ) INTO v_items
  FROM public.diagnostic_booking_items i
  WHERE i.diagnostic_booking_id = v_booking.id;

  -- 11. Return ONLY safe minimized confirmation data (no internal UUIDs)
  RETURN jsonb_build_object(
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
END;
$$;

REVOKE ALL ON FUNCTION public.create_guest_diagnostic_booking(
  uuid, uuid, public.collection_mode, text, text, text, date, text, text, text, uuid[], uuid[]
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_guest_diagnostic_booking(
  uuid, uuid, public.collection_mode, text, text, text, date, text, text, text, uuid[], uuid[]
) TO anon, authenticated;
