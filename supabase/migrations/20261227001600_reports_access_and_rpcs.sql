-- =============================================================================
-- 0016: Phase 9 — Report Upload Lifecycle & Secure OTP-Gated Patient Access
-- =============================================================================
-- 1. report_access_challenges (RLS enabled, service_role ONLY)
-- 2. Admin-only lifecycle RPCs:
--      - admin_update_sample_status
--      - admin_register_report_file
--      - admin_transition_report_status
-- 3. service_role-only guest verification RPCs:
--      - create_report_access_challenge
--      - verify_report_access_challenge
-- =============================================================================

-- 1. Report Access Challenges (hashed OTP only, never plaintext)
CREATE TABLE public.report_access_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  diagnostic_booking_id uuid NOT NULL REFERENCES public.diagnostic_bookings (id) ON DELETE CASCADE,
  contact_channel text NOT NULL CHECK (contact_channel IN ('email', 'sms')),
  contact_masked text NOT NULL,
  otp_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 10),
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_report_access_challenges_booking
  ON public.report_access_challenges (diagnostic_booking_id, created_at DESC);

ALTER TABLE public.report_access_challenges ENABLE ROW LEVEL SECURITY;
-- Intentionally NO anon/authenticated policies (service_role only).

-- 2. Admin RPC: Update or initialize lab sample status for a diagnostic booking
CREATE OR REPLACE FUNCTION public.admin_update_sample_status(
  p_booking_id uuid,
  p_status public.sample_status,
  p_notes text DEFAULT NULL
)
RETURNS public.lab_samples
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_booking public.diagnostic_bookings;
  v_sample public.lab_samples;
BEGIN
  IF v_caller IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: admin role required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_booking
  FROM public.diagnostic_bookings
  WHERE id = p_booking_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Diagnostic booking not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_sample
  FROM public.lab_samples
  WHERE diagnostic_booking_id = p_booking_id
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.lab_samples (
      diagnostic_booking_id, branch_id, sample_type, status, notes,
      collected_by, collected_at, received_by, received_at, processed_by, completed_at
    ) VALUES (
      v_booking.id,
      v_booking.branch_id,
      'Standard Diagnostic Sample',
      p_status,
      NULLIF(trim(COALESCE(p_notes, '')), ''),
      CASE WHEN p_status IN ('collected', 'received', 'processing', 'completed') THEN v_caller ELSE NULL END,
      CASE WHEN p_status IN ('collected', 'received', 'processing', 'completed') THEN timezone('utc', now()) ELSE NULL END,
      CASE WHEN p_status IN ('received', 'processing', 'completed') THEN v_caller ELSE NULL END,
      CASE WHEN p_status IN ('received', 'processing', 'completed') THEN timezone('utc', now()) ELSE NULL END,
      CASE WHEN p_status IN ('processing', 'completed') THEN v_caller ELSE NULL END,
      CASE WHEN p_status = 'completed' THEN timezone('utc', now()) ELSE NULL END
    )
    RETURNING * INTO v_sample;
  ELSE
    UPDATE public.lab_samples
    SET status = p_status,
        notes = COALESCE(NULLIF(trim(COALESCE(p_notes, '')), ''), notes),
        collected_by = CASE WHEN p_status = 'collected' AND collected_by IS NULL THEN v_caller ELSE collected_by END,
        collected_at = CASE WHEN p_status = 'collected' AND collected_at IS NULL THEN timezone('utc', now()) ELSE collected_at END,
        received_by = CASE WHEN p_status = 'received' AND received_by IS NULL THEN v_caller ELSE received_by END,
        received_at = CASE WHEN p_status = 'received' AND received_at IS NULL THEN timezone('utc', now()) ELSE received_at END,
        processed_by = CASE WHEN p_status = 'processing' AND processed_by IS NULL THEN v_caller ELSE processed_by END,
        completed_at = CASE WHEN p_status = 'completed' AND completed_at IS NULL THEN timezone('utc', now()) ELSE completed_at END,
        rejection_reason = CASE WHEN p_status = 'rejected' THEN NULLIF(trim(COALESCE(p_notes, '')), '') ELSE rejection_reason END
    WHERE id = v_sample.id
    RETURNING * INTO v_sample;
  END IF;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    v_caller,
    'sample_status_updated',
    'lab_samples',
    v_sample.id::text,
    jsonb_build_object(
      'booking_id', p_booking_id,
      'sample_code', v_sample.sample_code,
      'status', p_status,
      'notes', p_notes
    )
  );

  RETURN v_sample;
END;
$$;

-- 3. Admin RPC: Register an uploaded private report file (status = 'uploaded')
CREATE OR REPLACE FUNCTION public.admin_register_report_file(
  p_booking_id uuid,
  p_storage_path text,
  p_file_name text,
  p_mime_type text,
  p_size_bytes bigint,
  p_title text DEFAULT NULL
)
RETURNS public.reports
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_booking public.diagnostic_bookings;
  v_sample_id uuid;
  v_file_id uuid;
  v_report public.reports;
BEGIN
  IF v_caller IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: admin role required.' USING ERRCODE = '42501';
  END IF;

  IF p_mime_type NOT IN ('application/pdf', 'image/png', 'image/jpeg') THEN
    RAISE EXCEPTION 'Unsupported file type. Allowed: PDF, PNG, JPEG.' USING ERRCODE = '22023';
  END IF;

  IF p_size_bytes <= 0 OR p_size_bytes > 15728640 THEN
    RAISE EXCEPTION 'File size must be between 1 byte and 15 MiB.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_booking
  FROM public.diagnostic_bookings
  WHERE id = p_booking_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Diagnostic booking not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT id INTO v_sample_id
  FROM public.lab_samples
  WHERE diagnostic_booking_id = p_booking_id
  ORDER BY created_at DESC
  LIMIT 1;

  INSERT INTO public.stored_files (
    bucket_id, object_path, original_filename, mime_type, size_bytes, uploaded_by
  ) VALUES (
    'diagnostic-reports', trim(p_storage_path), trim(p_file_name), p_mime_type, p_size_bytes, v_caller
  )
  RETURNING id INTO v_file_id;

  INSERT INTO public.reports (
    diagnostic_booking_id, lab_sample_id, patient_id, branch_id,
    stored_file_id, title, status, uploaded_by, uploaded_at
  ) VALUES (
    v_booking.id,
    v_sample_id,
    v_booking.patient_id,
    v_booking.branch_id,
    v_file_id,
    COALESCE(NULLIF(trim(COALESCE(p_title, '')), ''), trim(p_file_name)),
    'uploaded'::public.report_status,
    v_caller,
    timezone('utc', now())
  )
  RETURNING * INTO v_report;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    v_caller,
    'report_file_uploaded',
    'reports',
    v_report.id::text,
    jsonb_build_object(
      'booking_id', v_booking.id,
      'report_ref', v_report.report_ref,
      'file_name', trim(p_file_name),
      'mime_type', p_mime_type,
      'size_bytes', p_size_bytes
    )
  );

  RETURN v_report;
END;
$$;

-- 4. Admin RPC: Transition report lifecycle status with strict audit logging
CREATE OR REPLACE FUNCTION public.admin_transition_report_status(
  p_report_id uuid,
  p_new_status public.report_status,
  p_notes text DEFAULT NULL
)
RETURNS public.reports
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_report public.reports;
  v_allowed boolean := false;
BEGIN
  IF v_caller IS NULL OR NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'Unauthorized: admin role required.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_report
  FROM public.reports
  WHERE id = p_report_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_report.status = p_new_status THEN
    RETURN v_report;
  END IF;

  v_allowed := CASE v_report.status
    WHEN 'pending' THEN p_new_status IN ('uploaded', 'rejected')
    WHEN 'uploaded' THEN p_new_status IN ('under_review', 'approved', 'released', 'rejected')
    WHEN 'under_review' THEN p_new_status IN ('approved', 'released', 'rejected')
    WHEN 'approved' THEN p_new_status IN ('released', 'rejected')
    WHEN 'released' THEN p_new_status IN ('rejected')
    WHEN 'rejected' THEN p_new_status IN ('under_review', 'uploaded')
    ELSE false
  END;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Invalid report status transition from % to %.', v_report.status, p_new_status
      USING ERRCODE = '22023';
  END IF;

  IF p_new_status = 'released' AND v_report.stored_file_id IS NULL THEN
    RAISE EXCEPTION 'Cannot release a report without an uploaded file.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.reports
  SET status = p_new_status,
      reviewed_by = CASE WHEN p_new_status IN ('under_review', 'approved', 'released') THEN COALESCE(reviewed_by, v_caller) ELSE reviewed_by END,
      reviewed_at = CASE WHEN p_new_status IN ('under_review', 'approved', 'released') THEN COALESCE(reviewed_at, timezone('utc', now())) ELSE reviewed_at END,
      approved_by = CASE WHEN p_new_status IN ('approved', 'released') THEN COALESCE(approved_by, v_caller) ELSE approved_by END,
      approved_at = CASE WHEN p_new_status IN ('approved', 'released') THEN COALESCE(approved_at, timezone('utc', now())) ELSE approved_at END,
      released_at = CASE
        WHEN p_new_status = 'released' THEN timezone('utc', now())
        WHEN p_new_status = 'rejected' THEN NULL
        ELSE released_at
      END,
      rejection_reason = CASE WHEN p_new_status = 'rejected' THEN NULLIF(trim(COALESCE(p_notes, '')), '') ELSE NULL END
  WHERE id = p_report_id
  RETURNING * INTO v_report;

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, details)
  VALUES (
    v_caller,
    'report_status_' || p_new_status::text,
    'reports',
    v_report.id::text,
    jsonb_build_object(
      'report_ref', v_report.report_ref,
      'new_status', p_new_status,
      'notes', p_notes
    )
  );

  RETURN v_report;
END;
$$;

-- 5. service_role RPC: Create OTP challenge (non-enumerating on mismatch)
CREATE OR REPLACE FUNCTION public.create_report_access_challenge(
  p_booking_ref text,
  p_contact text,
  p_otp_hash text,
  p_ttl_minutes integer DEFAULT 10
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ref text := upper(trim(COALESCE(p_booking_ref, '')));
  v_raw_contact text := trim(COALESCE(p_contact, ''));
  v_norm_phone text := regexp_replace(v_raw_contact, '[\s-]', '', 'g');
  v_norm_email text := lower(v_raw_contact);
  v_booking record;
  v_channel text;
  v_target text;
  v_masked text;
  v_expires timestamptz := timezone('utc', now()) + make_interval(mins => GREATEST(1, LEAST(p_ttl_minutes, 30)));
  v_challenge_id uuid;
BEGIN
  IF char_length(v_ref) < 6 OR char_length(v_raw_contact) < 5 OR char_length(COALESCE(p_otp_hash, '')) < 32 THEN
    RETURN jsonb_build_object('issued', false);
  END IF;

  SELECT db.id, db.booking_ref, pt.phone, pt.email
    INTO v_booking
  FROM public.diagnostic_bookings db
  JOIN public.patients pt ON pt.id = db.patient_id
  WHERE db.booking_ref = v_ref;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('issued', false);
  END IF;

  -- Require matching registered phone OR email
  IF v_raw_contact LIKE '%@%' THEN
    IF v_booking.email IS NULL OR lower(trim(v_booking.email)) <> v_norm_email THEN
      RETURN jsonb_build_object('issued', false);
    END IF;
    v_channel := 'email';
    v_target := lower(trim(v_booking.email));
    v_masked := left(split_part(v_target, '@', 1), 2) || '***@' || split_part(v_target, '@', 2);
  ELSE
    IF v_booking.phone IS NULL OR regexp_replace(trim(v_booking.phone), '[\s-]', '', 'g') <> v_norm_phone THEN
      RETURN jsonb_build_object('issued', false);
    END IF;
    v_channel := 'sms';
    v_target := regexp_replace(trim(v_booking.phone), '[\s-]', '', 'g');
    v_masked := repeat('*', GREATEST(char_length(v_target) - 4, 0)) || right(v_target, 4);
  END IF;

  -- Require at least ONE released report before issuing an OTP
  IF NOT EXISTS (
    SELECT 1 FROM public.reports r
    WHERE r.diagnostic_booking_id = v_booking.id
      AND r.status = 'released'
      AND r.stored_file_id IS NOT NULL
  ) THEN
    RETURN jsonb_build_object('issued', false);
  END IF;

  INSERT INTO public.report_access_challenges (
    diagnostic_booking_id, contact_channel, contact_masked, otp_hash, expires_at
  ) VALUES (
    v_booking.id, v_channel, v_masked, p_otp_hash, v_expires
  )
  RETURNING id INTO v_challenge_id;

  RETURN jsonb_build_object(
    'issued', true,
    'challenge_id', v_challenge_id,
    'contact_channel', v_channel,
    'contact_target', v_target,
    'contact_masked', v_masked,
    'expires_at', v_expires
  );
END;
$$;

-- 6. service_role RPC: Verify OTP challenge & return released reports ONLY
CREATE OR REPLACE FUNCTION public.verify_report_access_challenge(
  p_booking_ref text,
  p_otp_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ref text := upper(trim(COALESCE(p_booking_ref, '')));
  v_now timestamptz := timezone('utc', now());
  v_booking_id uuid;
  v_challenge public.report_access_challenges;
  v_reports jsonb;
BEGIN
  SELECT id INTO v_booking_id
  FROM public.diagnostic_bookings
  WHERE booking_ref = v_ref;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_otp');
  END IF;

  SELECT * INTO v_challenge
  FROM public.report_access_challenges
  WHERE diagnostic_booking_id = v_booking_id
    AND consumed_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_active_challenge');
  END IF;

  IF v_challenge.expires_at <= v_now THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'expired');
  END IF;

  IF v_challenge.attempts >= v_challenge.max_attempts THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'locked');
  END IF;

  IF v_challenge.otp_hash <> p_otp_hash THEN
    UPDATE public.report_access_challenges
    SET attempts = attempts + 1
    WHERE id = v_challenge.id;

    IF v_challenge.attempts + 1 >= v_challenge.max_attempts THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'locked');
    END IF;
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_otp');
  END IF;

  -- Consume challenge atomically (prevents replay)
  UPDATE public.report_access_challenges
  SET consumed_at = v_now
  WHERE id = v_challenge.id;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'report_id', r.id,
        'report_ref', r.report_ref,
        'title', r.title,
        'file_name', sf.original_filename,
        'mime_type', sf.mime_type,
        'size_bytes', sf.size_bytes,
        'released_at', r.released_at,
        'bucket_id', sf.bucket_id,
        'storage_path', sf.object_path
      )
      ORDER BY r.released_at DESC
    ),
    '[]'::jsonb
  ) INTO v_reports
  FROM public.reports r
  JOIN public.stored_files sf ON sf.id = r.stored_file_id
  WHERE r.diagnostic_booking_id = v_booking_id
    AND r.status = 'released';

  INSERT INTO public.audit_logs (action, entity_type, entity_id, details)
  VALUES (
    'report_downloaded',
    'diagnostic_bookings',
    v_booking_id::text,
    jsonb_build_object(
      'booking_ref', v_ref,
      'challenge_id', v_challenge.id,
      'report_count', jsonb_array_length(v_reports)
    )
  );

  RETURN jsonb_build_object('ok', true, 'reports', v_reports);
END;
$$;

-- 7. Permissions
REVOKE ALL ON FUNCTION public.admin_update_sample_status(uuid, public.sample_status, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_register_report_file(uuid, text, text, text, bigint, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_transition_report_status(uuid, public.report_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_sample_status(uuid, public.sample_status, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_register_report_file(uuid, text, text, text, bigint, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_transition_report_status(uuid, public.report_status, text) TO authenticated;

REVOKE ALL ON FUNCTION public.create_report_access_challenge(text, text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.verify_report_access_challenge(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_report_access_challenge(text, text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.verify_report_access_challenge(text, text) TO service_role;
