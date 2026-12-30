-- =============================================================================
-- 0013: Phase 7 — Session-Based Doctor Appointments & Clinic Queue Management
-- =============================================================================
-- Replaces exclusive per-patient doctor time-slot booking with HEALTH MAX's
-- session-based registration + clinic-managed serial queue model:
--   1. doctor_session_templates (recurring weekly schedules with max_bookings)
--   2. doctor_sessions (actual dated occurrences sharing one capacity pool)
--   3. doctor_appointments extended with session_id, booking_source, arrived_at,
--      serial_no (NULL on online/walk-in booking; assigned ONLY by admin after
--      BOTH arrival + payment verification), queue_status, payment audit fields
--   4. doctor_booking_idempotency (service_role ONLY)
--   5. Atomic RPCs for generation, guest booking (service_role only), walk-ins,
--      arrival, payment verification, atomic serial issuance, queue transitions
-- =============================================================================

-- 1. Enums
CREATE TYPE public.doctor_session_status AS ENUM (
  'scheduled',
  'cancelled',
  'completed'
);

CREATE TYPE public.doctor_queue_status AS ENUM (
  'not_arrived',
  'awaiting_payment',
  'waiting',
  'in_consultation',
  'completed',
  'no_show',
  'cancelled'
);

CREATE TYPE public.booking_source AS ENUM (
  'online',
  'walk_in'
);

-- 2. Recurring Weekly Consultation Session Templates
CREATE TABLE public.doctor_session_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.doctors (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time time NOT NULL,
  max_bookings integer NOT NULL CHECK (max_bookings > 0 AND max_bookings <= 500),
  is_active boolean NOT NULL DEFAULT true,
  effective_from date NOT NULL DEFAULT (timezone('Asia/Kolkata', now()))::date,
  effective_to date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (effective_to IS NULL OR effective_to >= effective_from),
  UNIQUE (doctor_id, branch_id, day_of_week, start_time)
);

CREATE INDEX idx_doctor_session_templates_lookup
  ON public.doctor_session_templates (doctor_id, branch_id, day_of_week)
  WHERE is_active = true;

CREATE TRIGGER trg_doctor_session_templates_updated_at
  BEFORE UPDATE ON public.doctor_session_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Actual Dated Consultation Sessions (shared capacity + atomic serial counter)
CREATE TABLE public.doctor_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.doctors (id) ON DELETE RESTRICT,
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE RESTRICT,
  template_id uuid REFERENCES public.doctor_session_templates (id) ON DELETE SET NULL,
  session_date date NOT NULL,
  start_time time NOT NULL,
  max_bookings integer NOT NULL CHECK (max_bookings > 0 AND max_bookings <= 500),
  booked_count integer NOT NULL DEFAULT 0 CHECK (booked_count >= 0),
  next_serial_no integer NOT NULL DEFAULT 0 CHECK (next_serial_no >= 0),
  status public.doctor_session_status NOT NULL DEFAULT 'scheduled',
  cancellation_reason text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (booked_count <= max_bookings),
  UNIQUE (doctor_id, branch_id, session_date, start_time)
);

CREATE INDEX idx_doctor_sessions_lookup
  ON public.doctor_sessions (doctor_id, branch_id, session_date)
  WHERE status = 'scheduled';

CREATE INDEX idx_doctor_sessions_date
  ON public.doctor_sessions (session_date, start_time);

CREATE TRIGGER trg_doctor_sessions_updated_at
  BEFORE UPDATE ON public.doctor_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Extend doctor_appointments for session-based booking & clinic serial queue
-- Drop the exclusive per-patient overlap constraint so multiple patients can
-- share a single consultation session.
ALTER TABLE public.doctor_appointments
  DROP CONSTRAINT IF EXISTS excl_doctor_overlapping_active_appointments;

ALTER TABLE public.doctor_appointments
  ADD COLUMN session_id uuid REFERENCES public.doctor_sessions (id) ON DELETE RESTRICT,
  ADD COLUMN booking_source public.booking_source NOT NULL DEFAULT 'online',
  ADD COLUMN arrived_at timestamptz,
  ADD COLUMN serial_no integer CHECK (serial_no IS NULL OR serial_no > 0),
  ADD COLUMN queue_status public.doctor_queue_status NOT NULL DEFAULT 'not_arrived',
  ADD COLUMN payment_verified_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN payment_verified_at timestamptz,
  ADD COLUMN payment_method text CHECK (
    payment_method IS NULL OR payment_method IN ('cash', 'upi', 'card', 'bank_transfer', 'online')
  ),
  ADD COLUMN payment_reference text;

-- Multiple bookings per session are ALLOWED; only non-null serial numbers
-- must be unique within a session.
CREATE UNIQUE INDEX uniq_doctor_appointments_session_serial
  ON public.doctor_appointments (session_id, serial_no)
  WHERE serial_no IS NOT NULL;

CREATE INDEX idx_doctor_appointments_session_queue
  ON public.doctor_appointments (session_id, queue_status, serial_no);

-- 5. Persistent Idempotency Table for Guest Doctor Bookings (service_role only)
CREATE TABLE public.doctor_booking_idempotency (
  idempotency_key uuid PRIMARY KEY,
  request_hash text NOT NULL,
  appointment_id uuid NOT NULL REFERENCES public.doctor_appointments (id) ON DELETE CASCADE,
  response_payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  expires_at timestamptz NOT NULL DEFAULT (timezone('utc', now()) + interval '24 hours')
);

CREATE INDEX idx_doctor_booking_idempotency_expires
  ON public.doctor_booking_idempotency (expires_at);

-- 6. Row Level Security
ALTER TABLE public.doctor_session_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_booking_idempotency ENABLE ROW LEVEL SECURITY;

-- Public read of active templates for published, active doctors & branches
CREATE POLICY doctor_session_templates_public_read ON public.doctor_session_templates
  FOR SELECT TO anon, authenticated
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.is_active = true AND d.is_published = true
    )
    AND EXISTS (
      SELECT 1 FROM public.branches b
      WHERE b.id = branch_id AND b.is_active = true AND b.is_published = true
    )
  );

-- Public read of future/today scheduled sessions for published, active doctors & branches
CREATE POLICY doctor_sessions_public_read ON public.doctor_sessions
  FOR SELECT TO anon, authenticated
  USING (
    status = 'scheduled'
    AND session_date >= (timezone('Asia/Kolkata', now()))::date
    AND EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.is_active = true AND d.is_published = true
    )
    AND EXISTS (
      SELECT 1 FROM public.branches b
      WHERE b.id = branch_id AND b.is_active = true AND b.is_published = true
    )
  );

-- Admin full management policies
CREATE POLICY doctor_session_templates_admin_all ON public.doctor_session_templates
  FOR ALL TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

CREATE POLICY doctor_sessions_admin_all ON public.doctor_sessions
  FOR ALL TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

-- doctor_booking_idempotency intentionally has NO anon/authenticated policies (service_role only).

-- =============================================================================
-- 7. RPC: Generate Dated Doctor Sessions from Active Templates (Admin Only)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.generate_doctor_sessions(
  p_from_date date,
  p_to_date date,
  p_doctor_id uuid DEFAULT NULL,
  p_branch_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_created integer := 0;
  v_day date;
  v_dow smallint;
  v_tpl record;
BEGIN
  IF v_caller IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: admin role required.' USING ERRCODE = '42501';
  END IF;

  IF p_from_date IS NULL OR p_to_date IS NULL OR p_to_date < p_from_date THEN
    RAISE EXCEPTION 'Invalid date range.' USING ERRCODE = '22023';
  END IF;

  IF (p_to_date - p_from_date) > 120 THEN
    RAISE EXCEPTION 'Generation window cannot exceed 120 days at a time.' USING ERRCODE = '22023';
  END IF;

  v_day := p_from_date;
  WHILE v_day <= p_to_date LOOP
    v_dow := EXTRACT(DOW FROM v_day)::smallint;

    FOR v_tpl IN
      SELECT t.*
      FROM public.doctor_session_templates t
      WHERE t.is_active = true
        AND t.day_of_week = v_dow
        AND t.effective_from <= v_day
        AND (t.effective_to IS NULL OR t.effective_to >= v_day)
        AND (p_doctor_id IS NULL OR t.doctor_id = p_doctor_id)
        AND (p_branch_id IS NULL OR t.branch_id = p_branch_id)
    LOOP
      -- Skip closed schedule exceptions
      IF EXISTS (
        SELECT 1 FROM public.schedule_exceptions se
        WHERE se.doctor_id = v_tpl.doctor_id
          AND se.branch_id = v_tpl.branch_id
          AND se.exception_date = v_day
          AND se.is_closed = true
      ) THEN
        CONTINUE;
      END IF;

      -- Skip approved leave that covers the entire session start hour
      IF EXISTS (
        SELECT 1 FROM public.doctor_leaves dl
        WHERE dl.doctor_id = v_tpl.doctor_id
          AND (dl.branch_id IS NULL OR dl.branch_id = v_tpl.branch_id)
          AND dl.status = 'approved'
          AND ((v_day + v_tpl.start_time) AT TIME ZONE 'Asia/Kolkata') >= dl.starts_at
          AND ((v_day + v_tpl.start_time) AT TIME ZONE 'Asia/Kolkata') < dl.ends_at
      ) THEN
        CONTINUE;
      END IF;

      INSERT INTO public.doctor_sessions (
        doctor_id, branch_id, template_id, session_date, start_time, max_bookings, status
      ) VALUES (
        v_tpl.doctor_id, v_tpl.branch_id, v_tpl.id, v_day, v_tpl.start_time, v_tpl.max_bookings, 'scheduled'
      )
      ON CONFLICT (doctor_id, branch_id, session_date, start_time) DO NOTHING;

      IF FOUND THEN
        v_created := v_created + 1;
      END IF;
    END LOOP;

    v_day := v_day + 1;
  END LOOP;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    v_caller,
    'doctor_sessions_generated',
    'doctor_sessions',
    COALESCE(p_doctor_id::text, 'all'),
    jsonb_build_object(
      'from_date', p_from_date,
      'to_date', p_to_date,
      'branch_id', p_branch_id,
      'created_count', v_created
    )
  );

  RETURN v_created;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_doctor_sessions(date, date, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_doctor_sessions(date, date, uuid, uuid) TO authenticated;

-- =============================================================================
-- 8. RPC: Guest Session-Based Doctor Booking (service_role ONLY)
-- =============================================================================
-- NEVER assigns a serial_no. Serial numbers are issued only at the clinic
-- reception after BOTH arrival confirmation AND payment verification.
CREATE OR REPLACE FUNCTION public.create_guest_doctor_booking(
  p_idempotency_key uuid,
  p_session_id uuid,
  p_full_name text,
  p_phone text,
  p_email text DEFAULT NULL,
  p_date_of_birth date DEFAULT NULL,
  p_gender text DEFAULT NULL,
  p_chief_complaint text DEFAULT NULL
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
  v_clean_complaint text := NULLIF(trim(COALESCE(p_chief_complaint, '')), '');
  v_request_hash text;
  v_existing public.doctor_booking_idempotency;
  v_session public.doctor_sessions;
  v_doctor record;
  v_branch record;
  v_fee numeric(12, 2);
  v_patient_id uuid;
  v_appointment public.doctor_appointments;
  v_starts_at timestamptz;
  v_ends_at timestamptz;
  v_now_local_date date;
  v_response jsonb;
BEGIN
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency key is required.' USING ERRCODE = '22023';
  END IF;

  -- Serialize concurrent identical retries on this idempotency key
  PERFORM pg_advisory_xact_lock(hashtext('hm_doc_idem:' || p_idempotency_key::text));

  v_request_hash := encode(
    extensions.digest(
      jsonb_build_object(
        'session_id', p_session_id,
        'full_name', v_clean_name,
        'phone', v_clean_phone,
        'email', v_clean_email,
        'dob', p_date_of_birth,
        'gender', p_gender,
        'chief_complaint', v_clean_complaint
      )::text,
      'sha256'
    ),
    'hex'
  );

  SELECT * INTO v_existing
  FROM public.doctor_booking_idempotency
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

  -- Lock the dated session row atomically
  SELECT * INTO v_session
  FROM public.doctor_sessions ds
  WHERE ds.id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected consultation session was not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_session.status <> 'scheduled' THEN
    RAISE EXCEPTION 'Selected consultation session is no longer accepting bookings.' USING ERRCODE = '23P01';
  END IF;

  SELECT id, name, timezone INTO v_branch
  FROM public.branches
  WHERE id = v_session.branch_id AND is_active = true AND is_published = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected branch is unavailable.' USING ERRCODE = 'P0002';
  END IF;

  SELECT d.id, d.full_name, d.consultation_fee_inr,
         dba.consultation_fee_override_inr,
         s.name AS speciality_name
    INTO v_doctor
  FROM public.doctors d
  JOIN public.doctor_branch_assignments dba
    ON dba.doctor_id = d.id AND dba.branch_id = v_branch.id AND dba.is_active = true
  LEFT JOIN public.specialities s ON s.id = d.speciality_id
  WHERE d.id = v_session.doctor_id AND d.is_active = true AND d.is_published = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected doctor is currently unavailable at this branch.' USING ERRCODE = 'P0002';
  END IF;

  v_now_local_date := (timezone(v_branch.timezone, now()))::date;
  IF v_session.session_date < v_now_local_date THEN
    RAISE EXCEPTION 'Selected consultation session date has passed.' USING ERRCODE = '22023';
  END IF;

  -- Shared capacity enforcement across online + walk-in registrations
  IF v_session.booked_count >= v_session.max_bookings THEN
    RAISE EXCEPTION 'This consultation session has reached maximum booking capacity.'
      USING ERRCODE = '23P01';
  END IF;

  v_fee := COALESCE(v_doctor.consultation_fee_override_inr, v_doctor.consultation_fee_inr, 0);
  v_starts_at := (v_session.session_date + v_session.start_time) AT TIME ZONE v_branch.timezone;
  v_ends_at := v_starts_at + interval '1 minute';

  UPDATE public.doctor_sessions
  SET booked_count = booked_count + 1
  WHERE id = v_session.id;

  INSERT INTO public.patients (full_name, phone, email, date_of_birth, gender)
  VALUES (v_clean_name, v_clean_phone, v_clean_email, p_date_of_birth, p_gender)
  RETURNING id INTO v_patient_id;

  INSERT INTO public.doctor_appointments (
    branch_id,
    doctor_id,
    patient_id,
    session_id,
    booking_source,
    starts_at,
    ends_at,
    status,
    queue_status,
    payment_status,
    consultation_fee_snapshot,
    discount_amount,
    total_amount,
    currency,
    chief_complaint,
    serial_no
  ) VALUES (
    v_branch.id,
    v_doctor.id,
    v_patient_id,
    v_session.id,
    'online',
    v_starts_at,
    v_ends_at,
    'confirmed'::public.appointment_status,
    'not_arrived'::public.doctor_queue_status,
    'pay_at_centre'::public.payment_state,
    v_fee,
    0,
    v_fee,
    'INR',
    v_clean_complaint,
    NULL
  )
  RETURNING * INTO v_appointment;

  v_response := jsonb_build_object(
    'appointment_ref', v_appointment.appointment_ref,
    'status', v_appointment.status,
    'queue_status', v_appointment.queue_status,
    'payment_status', v_appointment.payment_status,
    'doctor_name', v_doctor.full_name,
    'speciality_name', v_doctor.speciality_name,
    'branch_name', v_branch.name,
    'session_date', v_session.session_date,
    'session_start_time', to_char(v_session.start_time, 'HH24:MI'),
    'patient_name', v_clean_name,
    'patient_phone_masked', repeat('*', GREATEST(char_length(v_clean_phone) - 4, 0)) || right(v_clean_phone, 4),
    'consultation_fee_inr', v_appointment.total_amount,
    'currency', v_appointment.currency
  );

  INSERT INTO public.doctor_booking_idempotency (
    idempotency_key, request_hash, appointment_id, response_payload
  ) VALUES (
    p_idempotency_key, v_request_hash, v_appointment.id, v_response
  );

  RETURN v_response;
END;
$$;

REVOKE ALL ON FUNCTION public.create_guest_doctor_booking(
  uuid, uuid, text, text, text, date, text, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_guest_doctor_booking(
  uuid, uuid, text, text, text, date, text, text
) TO service_role;

-- =============================================================================
-- 9. RPC: Admin Walk-In Registration (Shares Same Session Capacity)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.register_walkin_doctor_appointment(
  p_session_id uuid,
  p_full_name text,
  p_phone text,
  p_email text DEFAULT NULL,
  p_date_of_birth date DEFAULT NULL,
  p_gender text DEFAULT NULL,
  p_chief_complaint text DEFAULT NULL
)
RETURNS public.doctor_appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_clean_name text := trim(COALESCE(p_full_name, ''));
  v_clean_phone text := regexp_replace(trim(COALESCE(p_phone, '')), '[\s-]', '', 'g');
  v_clean_email text := NULLIF(lower(trim(COALESCE(p_email, ''))), '');
  v_clean_complaint text := NULLIF(trim(COALESCE(p_chief_complaint, '')), '');
  v_session public.doctor_sessions;
  v_branch record;
  v_fee numeric(12, 2);
  v_patient_id uuid;
  v_appointment public.doctor_appointments;
  v_starts_at timestamptz;
BEGIN
  IF v_caller IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: admin role required.' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 120 THEN
    RAISE EXCEPTION 'Please provide a valid full name.' USING ERRCODE = '22023';
  END IF;

  IF v_clean_phone !~ '^(?:\+91)?[6-9]\d{9}$' THEN
    RAISE EXCEPTION 'Please provide a valid 10-digit Indian mobile number.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_session
  FROM public.doctor_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Consultation session not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_session.status <> 'scheduled' THEN
    RAISE EXCEPTION 'Consultation session is not open for registration.' USING ERRCODE = '23P01';
  END IF;

  IF v_session.booked_count >= v_session.max_bookings THEN
    RAISE EXCEPTION 'This consultation session has reached maximum booking capacity.'
      USING ERRCODE = '23P01';
  END IF;

  SELECT id, timezone INTO v_branch FROM public.branches WHERE id = v_session.branch_id;

  SELECT COALESCE(dba.consultation_fee_override_inr, d.consultation_fee_inr, 0)
    INTO v_fee
  FROM public.doctors d
  LEFT JOIN public.doctor_branch_assignments dba
    ON dba.doctor_id = d.id AND dba.branch_id = v_session.branch_id AND dba.is_active = true
  WHERE d.id = v_session.doctor_id;

  v_starts_at := (v_session.session_date + v_session.start_time) AT TIME ZONE v_branch.timezone;

  UPDATE public.doctor_sessions
  SET booked_count = booked_count + 1
  WHERE id = v_session.id;

  INSERT INTO public.patients (full_name, phone, email, date_of_birth, gender)
  VALUES (v_clean_name, v_clean_phone, v_clean_email, p_date_of_birth, p_gender)
  RETURNING id INTO v_patient_id;

  INSERT INTO public.doctor_appointments (
    branch_id, doctor_id, patient_id, session_id, booking_source, booked_by_user_id,
    starts_at, ends_at, status, queue_status, payment_status,
    consultation_fee_snapshot, discount_amount, total_amount, currency,
    chief_complaint, serial_no
  ) VALUES (
    v_session.branch_id, v_session.doctor_id, v_patient_id, v_session.id, 'walk_in', v_caller,
    v_starts_at, v_starts_at + interval '1 minute',
    'confirmed'::public.appointment_status,
    'not_arrived'::public.doctor_queue_status,
    'pay_at_centre'::public.payment_state,
    v_fee, 0, v_fee, 'INR',
    v_clean_complaint, NULL
  )
  RETURNING * INTO v_appointment;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    v_caller,
    'walkin_appointment_registered',
    'doctor_appointments',
    v_appointment.id::text,
    jsonb_build_object(
      'appointment_ref', v_appointment.appointment_ref,
      'session_id', v_session.id
    )
  );

  RETURN v_appointment;
END;
$$;

REVOKE ALL ON FUNCTION public.register_walkin_doctor_appointment(
  uuid, text, text, text, date, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_walkin_doctor_appointment(
  uuid, text, text, text, date, text, text
) TO authenticated;

-- =============================================================================
-- 10. RPC: Confirm Patient Arrival at Clinic (Admin Only)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.confirm_appointment_arrival(
  p_appointment_id uuid
)
RETURNS public.doctor_appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_appt public.doctor_appointments;
  v_next_queue public.doctor_queue_status;
BEGIN
  IF v_caller IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: admin role required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_appt
  FROM public.doctor_appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Appointment not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_appt.queue_status IN ('cancelled', 'completed', 'no_show') THEN
    RAISE EXCEPTION 'Cannot confirm arrival for an appointment in status %.', v_appt.queue_status
      USING ERRCODE = '22023';
  END IF;

  v_next_queue := CASE
    WHEN v_appt.queue_status = 'not_arrived' AND v_appt.payment_status <> 'paid'
      THEN 'awaiting_payment'::public.doctor_queue_status
    ELSE v_appt.queue_status
  END;

  UPDATE public.doctor_appointments
  SET arrived_at = COALESCE(arrived_at, timezone('utc', now())),
      checked_in_at = COALESCE(checked_in_at, timezone('utc', now())),
      queue_status = v_next_queue
  WHERE id = p_appointment_id
  RETURNING * INTO v_appt;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    v_caller,
    'appointment_arrival_confirmed',
    'doctor_appointments',
    v_appt.id::text,
    jsonb_build_object('appointment_ref', v_appt.appointment_ref, 'queue_status', v_appt.queue_status)
  );

  RETURN v_appt;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_appointment_arrival(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_appointment_arrival(uuid) TO authenticated;

-- =============================================================================
-- 11. RPC: Verify Clinic Payment for Appointment (Admin Only)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.verify_appointment_payment(
  p_appointment_id uuid,
  p_payment_method text,
  p_payment_reference text DEFAULT NULL
)
RETURNS public.doctor_appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_appt public.doctor_appointments;
BEGIN
  IF v_caller IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: admin role required.' USING ERRCODE = '42501';
  END IF;

  IF p_payment_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'online') THEN
    RAISE EXCEPTION 'Invalid payment method.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_appt
  FROM public.doctor_appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Appointment not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_appt.queue_status IN ('cancelled', 'completed', 'no_show') THEN
    RAISE EXCEPTION 'Cannot verify payment for an appointment in status %.', v_appt.queue_status
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.doctor_appointments
  SET payment_status = 'paid'::public.payment_state,
      payment_verified_by = v_caller,
      payment_verified_at = timezone('utc', now()),
      payment_method = p_payment_method,
      payment_reference = NULLIF(trim(COALESCE(p_payment_reference, '')), '')
  WHERE id = p_appointment_id
  RETURNING * INTO v_appt;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    v_caller,
    'appointment_payment_verified',
    'doctor_appointments',
    v_appt.id::text,
    jsonb_build_object(
      'appointment_ref', v_appt.appointment_ref,
      'method', p_payment_method,
      'reference', v_appt.payment_reference
    )
  );

  RETURN v_appt;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_appointment_payment(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_appointment_payment(uuid, text, text) TO authenticated;

-- =============================================================================
-- 12. RPC: Atomic Serial Number Issuance (Admin Only, Arrived + Paid Required)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.issue_appointment_serial_number(
  p_appointment_id uuid
)
RETURNS public.doctor_appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_appt public.doctor_appointments;
  v_session public.doctor_sessions;
  v_serial integer;
BEGIN
  IF v_caller IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: admin role required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_appt
  FROM public.doctor_appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Appointment not found.' USING ERRCODE = 'P0002';
  END IF;

  -- Idempotent retry: never issue a second serial number
  IF v_appt.serial_no IS NOT NULL THEN
    RETURN v_appt;
  END IF;

  IF v_appt.session_id IS NULL THEN
    RAISE EXCEPTION 'Appointment is not linked to a consultation session.' USING ERRCODE = '22023';
  END IF;

  IF v_appt.queue_status IN ('cancelled', 'completed', 'no_show') THEN
    RAISE EXCEPTION 'Cannot issue a serial number for an appointment in status %.', v_appt.queue_status
      USING ERRCODE = '22023';
  END IF;

  IF v_appt.arrived_at IS NULL THEN
    RAISE EXCEPTION 'Patient arrival must be confirmed before issuing a serial number.'
      USING ERRCODE = '22023';
  END IF;

  IF v_appt.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'Payment must be verified before issuing a serial number.'
      USING ERRCODE = '22023';
  END IF;

  -- Lock the session row to serialize counter increments across concurrent staff
  SELECT * INTO v_session
  FROM public.doctor_sessions
  WHERE id = v_appt.session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Associated consultation session not found.' USING ERRCODE = 'P0002';
  END IF;

  v_serial := v_session.next_serial_no + 1;

  UPDATE public.doctor_sessions
  SET next_serial_no = v_serial
  WHERE id = v_session.id;

  UPDATE public.doctor_appointments
  SET serial_no = v_serial,
      queue_status = 'waiting'::public.doctor_queue_status,
      status = 'checked_in'::public.appointment_status
  WHERE id = p_appointment_id
  RETURNING * INTO v_appt;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    v_caller,
    'appointment_serial_issued',
    'doctor_appointments',
    v_appt.id::text,
    jsonb_build_object(
      'appointment_ref', v_appt.appointment_ref,
      'session_id', v_session.id,
      'serial_no', v_serial
    )
  );

  RETURN v_appt;
END;
$$;

REVOKE ALL ON FUNCTION public.issue_appointment_serial_number(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_appointment_serial_number(uuid) TO authenticated;

-- =============================================================================
-- 13. RPC: Queue Status Transition Enforcement (Admin Only)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.update_appointment_queue_status(
  p_appointment_id uuid,
  p_new_status public.doctor_queue_status,
  p_reason text DEFAULT NULL
)
RETURNS public.doctor_appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_appt public.doctor_appointments;
  v_allowed boolean := false;
  v_mapped_appt_status public.appointment_status;
BEGIN
  IF v_caller IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: admin role required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_appt
  FROM public.doctor_appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Appointment not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_appt.queue_status = p_new_status THEN
    RETURN v_appt;
  END IF;

  -- Strict transition table
  v_allowed := CASE v_appt.queue_status
    WHEN 'not_arrived' THEN p_new_status IN ('awaiting_payment', 'no_show', 'cancelled')
    WHEN 'awaiting_payment' THEN p_new_status IN ('no_show', 'cancelled')
    WHEN 'waiting' THEN p_new_status IN ('in_consultation', 'no_show', 'cancelled')
    WHEN 'in_consultation' THEN p_new_status IN ('completed')
    ELSE false
  END;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Invalid queue transition from % to %.', v_appt.queue_status, p_new_status
      USING ERRCODE = '22023';
  END IF;

  -- Release shared session capacity on cancellation
  IF p_new_status = 'cancelled' AND v_appt.session_id IS NOT NULL THEN
    UPDATE public.doctor_sessions
    SET booked_count = GREATEST(booked_count - 1, 0)
    WHERE id = v_appt.session_id;
  END IF;

  v_mapped_appt_status := CASE p_new_status
    WHEN 'in_consultation' THEN 'in_consultation'::public.appointment_status
    WHEN 'completed' THEN 'completed'::public.appointment_status
    WHEN 'no_show' THEN 'no_show'::public.appointment_status
    WHEN 'cancelled' THEN 'cancelled'::public.appointment_status
    WHEN 'waiting' THEN 'checked_in'::public.appointment_status
    ELSE v_appt.status
  END;

  UPDATE public.doctor_appointments
  SET queue_status = p_new_status,
      status = v_mapped_appt_status,
      cancellation_reason = CASE WHEN p_new_status = 'cancelled' THEN NULLIF(trim(COALESCE(p_reason, '')), '') ELSE cancellation_reason END,
      cancelled_at = CASE WHEN p_new_status = 'cancelled' THEN timezone('utc', now()) ELSE cancelled_at END,
      completed_at = CASE WHEN p_new_status = 'completed' THEN timezone('utc', now()) ELSE completed_at END
  WHERE id = p_appointment_id
  RETURNING * INTO v_appt;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    v_caller,
    'appointment_queue_status_updated',
    'doctor_appointments',
    v_appt.id::text,
    jsonb_build_object(
      'appointment_ref', v_appt.appointment_ref,
      'to_status', p_new_status,
      'reason', p_reason
    )
  );

  RETURN v_appt;
END;
$$;

REVOKE ALL ON FUNCTION public.update_appointment_queue_status(uuid, public.doctor_queue_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_appointment_queue_status(uuid, public.doctor_queue_status, text) TO authenticated;
