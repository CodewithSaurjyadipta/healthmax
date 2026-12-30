-- =============================================================================
-- 0009: Atomic Booking RPCs, Role Assignment & Patient Account Linking
-- =============================================================================

-- 1. Authorized admin-only role assignment
CREATE OR REPLACE FUNCTION public.assign_user_role(
  p_target_user_id uuid,
  p_role public.app_role
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: only active admins can assign roles'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.user_roles (user_id, role, assigned_by)
  VALUES (p_target_user_id, p_role, auth.uid())
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    auth.uid(),
    'role_assigned',
    'user_roles',
    p_target_user_id::text,
    jsonb_build_object('role', p_role::text)
  );
END;
$$;

-- 2. Link an existing walk-in patient record to a verified profile (admin/receptionist)
CREATE OR REPLACE FUNCTION public.link_patient_profile(
  p_patient_id uuid,
  p_profile_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role('admin') OR public.has_role('receptionist')) THEN
    RAISE EXCEPTION 'Unauthorized: admin or receptionist role required'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.patients
  SET profile_id = p_profile_id
  WHERE id = p_patient_id
    AND profile_id IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Patient not found or already linked to an account'
      USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    auth.uid(),
    'patient_profile_linked',
    'patients',
    p_patient_id::text,
    jsonb_build_object('profile_id', p_profile_id::text)
  );
END;
$$;

-- 3. Atomic Doctor Appointment Booking (prevents overlaps, checks schedule/leave/exceptions/holds)
CREATE OR REPLACE FUNCTION public.book_doctor_appointment(
  p_doctor_id uuid,
  p_branch_id uuid,
  p_patient_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_chief_complaint text DEFAULT NULL,
  p_payment_status public.payment_state DEFAULT 'pay_at_centre'
)
RETURNS public.doctor_appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_is_staff boolean;
  v_tz text;
  v_local_date date;
  v_local_dow smallint;
  v_local_start time;
  v_local_end time;
  v_fee numeric(12, 2);
  v_slot_range tstzrange;
  v_exception record;
  v_appointment public.doctor_appointments;
BEGIN
  IF v_caller IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  v_is_staff := public.has_role('admin') OR public.has_role('receptionist');
  IF NOT v_is_staff THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.patients pt
      WHERE pt.id = p_patient_id AND pt.profile_id = v_caller AND pt.is_active = true
    ) THEN
      RAISE EXCEPTION 'Unauthorized: cannot book for another patient' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'Appointment end time must be after start time' USING ERRCODE = '22023';
  END IF;

  -- Transaction-scoped advisory lock per (doctor, branch, UTC day)
  PERFORM pg_advisory_xact_lock(
    hashtext(p_doctor_id::text || ':' || p_branch_id::text || ':' || to_char(p_starts_at, 'YYYY-MM-DD'))
  );

  -- Verify branch & doctor assignment and resolve server-side fee
  SELECT b.timezone,
         COALESCE(dba.consultation_fee_override_inr, d.consultation_fee_inr)
    INTO v_tz, v_fee
  FROM public.doctor_branch_assignments dba
  JOIN public.doctors d ON d.id = dba.doctor_id
  JOIN public.branches b ON b.id = dba.branch_id
  WHERE dba.doctor_id = p_doctor_id
    AND dba.branch_id = p_branch_id
    AND dba.is_active = true
    AND d.is_active = true
    AND b.is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Doctor is not actively assigned to the selected branch' USING ERRCODE = 'P0002';
  END IF;

  v_local_date := (p_starts_at AT TIME ZONE v_tz)::date;
  v_local_dow := EXTRACT(DOW FROM (p_starts_at AT TIME ZONE v_tz))::smallint;
  v_local_start := (p_starts_at AT TIME ZONE v_tz)::time;
  v_local_end := (p_ends_at AT TIME ZONE v_tz)::time;
  v_slot_range := tstzrange(p_starts_at, p_ends_at, '[)');

  -- Check schedule exceptions
  SELECT * INTO v_exception
  FROM public.schedule_exceptions se
  WHERE se.doctor_id = p_doctor_id
    AND se.branch_id = p_branch_id
    AND se.exception_date = v_local_date;

  IF FOUND THEN
    IF v_exception.is_closed THEN
      RAISE EXCEPTION 'Doctor schedule is closed on %', v_local_date USING ERRCODE = '23P01';
    END IF;
    IF v_local_start < v_exception.override_start_time OR v_local_end > v_exception.override_end_time THEN
      RAISE EXCEPTION 'Requested time falls outside exception hours' USING ERRCODE = '23P01';
    END IF;
  ELSE
    IF NOT EXISTS (
      SELECT 1 FROM public.doctor_schedules ds
      WHERE ds.doctor_id = p_doctor_id
        AND ds.branch_id = p_branch_id
        AND ds.day_of_week = v_local_dow
        AND ds.is_active = true
        AND v_local_start >= ds.start_time
        AND v_local_end <= ds.end_time
    ) THEN
      RAISE EXCEPTION 'Requested time falls outside doctor working hours' USING ERRCODE = '23P01';
    END IF;
  END IF;

  -- Check approved leave
  IF EXISTS (
    SELECT 1 FROM public.doctor_leaves dl
    WHERE dl.doctor_id = p_doctor_id
      AND (dl.branch_id IS NULL OR dl.branch_id = p_branch_id)
      AND dl.status = 'approved'
      AND tstzrange(dl.starts_at, dl.ends_at, '[)') && v_slot_range
  ) THEN
    RAISE EXCEPTION 'Doctor is on approved leave during this time' USING ERRCODE = '23P01';
  END IF;

  -- Check active non-expired holds by other users
  IF EXISTS (
    SELECT 1 FROM public.doctor_slot_holds h
    WHERE h.doctor_id = p_doctor_id
      AND h.branch_id = p_branch_id
      AND h.released_at IS NULL
      AND h.expires_at > timezone('utc', now())
      AND h.held_by_user_id IS DISTINCT FROM v_caller
      AND h.slot_range && v_slot_range
  ) THEN
    RAISE EXCEPTION 'Slot is temporarily held by another booking' USING ERRCODE = '23P01';
  END IF;

  -- Insert appointment (GiST exclusion constraint enforces overlap safety)
  INSERT INTO public.doctor_appointments (
    branch_id,
    doctor_id,
    patient_id,
    booked_by_user_id,
    starts_at,
    ends_at,
    status,
    payment_status,
    consultation_fee_snapshot,
    discount_amount,
    total_amount,
    currency,
    chief_complaint
  ) VALUES (
    p_branch_id,
    p_doctor_id,
    p_patient_id,
    v_caller,
    p_starts_at,
    p_ends_at,
    CASE WHEN p_payment_status = 'pending' THEN 'pending_payment'::public.appointment_status ELSE 'confirmed'::public.appointment_status END,
    p_payment_status,
    v_fee,
    0,
    v_fee,
    'INR',
    p_chief_complaint
  )
  RETURNING * INTO v_appointment;

  RETURN v_appointment;
END;
$$;

-- 4. Atomic Diagnostic Booking (SELECT FOR UPDATE slot capacity + DB price snapshots)
CREATE OR REPLACE FUNCTION public.book_diagnostic_tests(
  p_branch_id uuid,
  p_patient_id uuid,
  p_collection_slot_id uuid,
  p_collection_mode public.collection_mode,
  p_test_ids uuid[] DEFAULT '{}',
  p_package_ids uuid[] DEFAULT '{}',
  p_home_address text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_payment_status public.payment_state DEFAULT 'pay_at_centre'
)
RETURNS public.diagnostic_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_is_staff boolean;
  v_slot public.collection_slots;
  v_subtotal numeric(12, 2) := 0;
  v_test_subtotal numeric(12, 2) := 0;
  v_pkg_subtotal numeric(12, 2) := 0;
  v_booking public.diagnostic_bookings;
BEGIN
  IF v_caller IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  v_is_staff := public.has_role('admin') OR public.has_role('receptionist');
  IF NOT v_is_staff THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.patients pt
      WHERE pt.id = p_patient_id AND pt.profile_id = v_caller AND pt.is_active = true
    ) THEN
      RAISE EXCEPTION 'Unauthorized: cannot book for another patient' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF COALESCE(array_length(p_test_ids, 1), 0) = 0
     AND COALESCE(array_length(p_package_ids, 1), 0) = 0 THEN
    RAISE EXCEPTION 'At least one diagnostic test or health package is required'
      USING ERRCODE = '22023';
  END IF;

  -- Lock the collection slot row atomically
  SELECT * INTO v_slot
  FROM public.collection_slots cs
  WHERE cs.id = p_collection_slot_id
    AND cs.branch_id = p_branch_id
    AND cs.collection_mode = p_collection_mode
    AND cs.is_active = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection slot not found or inactive' USING ERRCODE = 'P0002';
  END IF;

  IF (v_slot.reserved_count + v_slot.confirmed_count) >= v_slot.capacity THEN
    RAISE EXCEPTION 'Collection slot has reached maximum capacity' USING ERRCODE = '23P01';
  END IF;

  -- Compute prices strictly from database records
  IF COALESCE(array_length(p_test_ids, 1), 0) > 0 THEN
    SELECT COALESCE(SUM(dt.price_inr), 0) INTO v_test_subtotal
    FROM public.diagnostic_tests dt
    WHERE dt.id = ANY(p_test_ids) AND dt.is_active = true;
  END IF;

  IF COALESCE(array_length(p_package_ids, 1), 0) > 0 THEN
    SELECT COALESCE(SUM(hp.price_inr), 0) INTO v_pkg_subtotal
    FROM public.health_packages hp
    WHERE hp.id = ANY(p_package_ids) AND hp.is_active = true;
  END IF;

  v_subtotal := v_test_subtotal + v_pkg_subtotal;

  -- Consume slot capacity atomically
  IF p_payment_status = 'pending' THEN
    UPDATE public.collection_slots
    SET reserved_count = reserved_count + 1
    WHERE id = v_slot.id;
  ELSE
    UPDATE public.collection_slots
    SET confirmed_count = confirmed_count + 1
    WHERE id = v_slot.id;
  END IF;

  INSERT INTO public.diagnostic_bookings (
    branch_id,
    patient_id,
    collection_slot_id,
    collection_mode,
    home_collection_address,
    booked_by_user_id,
    status,
    payment_status,
    subtotal_amount,
    discount_amount,
    total_amount,
    currency,
    notes
  ) VALUES (
    p_branch_id,
    p_patient_id,
    p_collection_slot_id,
    p_collection_mode,
    p_home_address,
    v_caller,
    CASE WHEN p_payment_status = 'pending' THEN 'pending_payment'::public.diagnostic_booking_status ELSE 'confirmed'::public.diagnostic_booking_status END,
    p_payment_status,
    v_subtotal,
    0,
    v_subtotal,
    'INR',
    p_notes
  )
  RETURNING * INTO v_booking;

  -- Snapshot diagnostic test prices
  IF COALESCE(array_length(p_test_ids, 1), 0) > 0 THEN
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
    WHERE dt.id = ANY(p_test_ids) AND dt.is_active = true;
  END IF;

  -- Snapshot health package prices
  IF COALESCE(array_length(p_package_ids, 1), 0) > 0 THEN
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
    WHERE hp.id = ANY(p_package_ids) AND hp.is_active = true;
  END IF;

  RETURN v_booking;
END;
$$;

-- 5. Cancel diagnostic booking and release slot capacity atomically
CREATE OR REPLACE FUNCTION public.cancel_diagnostic_booking(
  p_booking_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS public.diagnostic_bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_is_staff boolean;
  v_booking public.diagnostic_bookings;
BEGIN
  IF v_caller IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_booking
  FROM public.diagnostic_bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Diagnostic booking not found' USING ERRCODE = 'P0002';
  END IF;

  v_is_staff := public.has_role('admin') OR public.has_role('receptionist');
  IF NOT v_is_staff AND v_booking.patient_id IS DISTINCT FROM public.current_patient_id() THEN
    RAISE EXCEPTION 'Unauthorized: cannot cancel another patient booking' USING ERRCODE = '42501';
  END IF;

  IF v_booking.status IN ('cancelled', 'completed', 'expired') THEN
    RAISE EXCEPTION 'Booking cannot be cancelled from status %', v_booking.status USING ERRCODE = '22023';
  END IF;

  -- Release reserved or confirmed capacity safely
  IF v_booking.status = 'pending_payment' THEN
    UPDATE public.collection_slots
    SET reserved_count = GREATEST(reserved_count - 1, 0)
    WHERE id = v_booking.collection_slot_id;
  ELSE
    UPDATE public.collection_slots
    SET confirmed_count = GREATEST(confirmed_count - 1, 0)
    WHERE id = v_booking.collection_slot_id;
  END IF;

  UPDATE public.diagnostic_bookings
  SET status = 'cancelled',
      cancellation_reason = p_reason,
      cancelled_at = timezone('utc', now())
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- Restrict RPC execution strictly to authenticated users (never anon/PUBLIC)
REVOKE ALL ON FUNCTION public.assign_user_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.link_patient_profile(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.book_doctor_appointment(uuid, uuid, uuid, timestamptz, timestamptz, text, public.payment_state) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.book_diagnostic_tests(uuid, uuid, uuid, public.collection_mode, uuid[], uuid[], text, text, public.payment_state) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_diagnostic_booking(uuid, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.assign_user_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.link_patient_profile(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.book_doctor_appointment(uuid, uuid, uuid, timestamptz, timestamptz, text, public.payment_state) TO authenticated;
GRANT EXECUTE ON FUNCTION public.book_diagnostic_tests(uuid, uuid, uuid, public.collection_mode, uuid[], uuid[], text, text, public.payment_state) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_diagnostic_booking(uuid, text) TO authenticated;
