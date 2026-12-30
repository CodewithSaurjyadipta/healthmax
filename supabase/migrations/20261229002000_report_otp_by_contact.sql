-- =============================================================================
-- HEALTH MAX — Contact-Only Report OTP Access RPCs (No Lab Reference Required)
-- Keeps full OTP security: hashed OTP, 10-min expiry, max 5 attempts,
-- released-only gate, private Storage signed URLs, and audit logging.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_report_access_challenge_by_contact(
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
  v_raw_contact text := trim(COALESCE(p_contact, ''));
  v_norm_phone text := right(regexp_replace(v_raw_contact, '\D', '', 'g'), 10);
  v_norm_email text := lower(v_raw_contact);
  v_is_email boolean := v_raw_contact LIKE '%@%';
  v_booking record;
  v_channel text;
  v_target text;
  v_masked text;
  v_expires timestamptz := timezone('utc', now()) + make_interval(mins => GREATEST(1, LEAST(p_ttl_minutes, 30)));
  v_challenge_id uuid;
BEGIN
  IF char_length(v_raw_contact) < 5 OR char_length(COALESCE(p_otp_hash, '')) < 32 THEN
    RETURN jsonb_build_object('issued', false);
  END IF;

  IF v_is_email THEN
    SELECT db.id, db.booking_ref, pt.phone, pt.email
      INTO v_booking
    FROM public.diagnostic_bookings db
    JOIN public.patients pt ON pt.id = db.patient_id
    WHERE pt.email IS NOT NULL
      AND lower(trim(pt.email)) = v_norm_email
      AND EXISTS (
        SELECT 1 FROM public.reports r
        WHERE r.diagnostic_booking_id = db.id
          AND r.status = 'released'
          AND r.stored_file_id IS NOT NULL
      )
    ORDER BY db.created_at DESC
    LIMIT 1;
  ELSE
    IF char_length(v_norm_phone) < 10 THEN
      RETURN jsonb_build_object('issued', false);
    END IF;
    SELECT db.id, db.booking_ref, pt.phone, pt.email
      INTO v_booking
    FROM public.diagnostic_bookings db
    JOIN public.patients pt ON pt.id = db.patient_id
    WHERE pt.phone IS NOT NULL
      AND right(regexp_replace(pt.phone, '\D', '', 'g'), 10) = v_norm_phone
      AND EXISTS (
        SELECT 1 FROM public.reports r
        WHERE r.diagnostic_booking_id = db.id
          AND r.status = 'released'
          AND r.stored_file_id IS NOT NULL
      )
    ORDER BY db.created_at DESC
    LIMIT 1;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('issued', false);
  END IF;

  IF v_is_email THEN
    v_channel := 'email';
    v_target := lower(trim(v_booking.email));
    v_masked := left(split_part(v_target, '@', 1), 2) || '***@' || split_part(v_target, '@', 2);
  ELSE
    v_channel := 'sms';
    v_target := regexp_replace(trim(v_booking.phone), '[\s-]', '', 'g');
    v_masked := repeat('*', GREATEST(char_length(v_target) - 4, 0)) || right(v_target, 4);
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
    'booking_ref', v_booking.booking_ref,
    'contact_channel', v_channel,
    'contact_target', v_target,
    'contact_masked', v_masked,
    'expires_at', v_expires
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_report_access_challenge_by_contact(
  p_contact text,
  p_otp_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_raw_contact text := trim(COALESCE(p_contact, ''));
  v_norm_phone text := right(regexp_replace(v_raw_contact, '\D', '', 'g'), 10);
  v_norm_email text := lower(v_raw_contact);
  v_is_email boolean := v_raw_contact LIKE '%@%';
  v_now timestamptz := timezone('utc', now());
  v_challenge public.report_access_challenges;
  v_reports jsonb;
BEGIN
  IF v_is_email THEN
    SELECT c.* INTO v_challenge
    FROM public.report_access_challenges c
    JOIN public.diagnostic_bookings db ON db.id = c.diagnostic_booking_id
    JOIN public.patients pt ON pt.id = db.patient_id
    WHERE c.consumed_at IS NULL
      AND pt.email IS NOT NULL
      AND lower(trim(pt.email)) = v_norm_email
    ORDER BY c.created_at DESC
    LIMIT 1
    FOR UPDATE OF c;
  ELSE
    SELECT c.* INTO v_challenge
    FROM public.report_access_challenges c
    JOIN public.diagnostic_bookings db ON db.id = c.diagnostic_booking_id
    JOIN public.patients pt ON pt.id = db.patient_id
    WHERE c.consumed_at IS NULL
      AND pt.phone IS NOT NULL
      AND right(regexp_replace(pt.phone, '\D', '', 'g'), 10) = v_norm_phone
    ORDER BY c.created_at DESC
    LIMIT 1
    FOR UPDATE OF c;
  END IF;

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

  UPDATE public.report_access_challenges
  SET consumed_at = v_now
  WHERE id = v_challenge.id;

  -- Return ALL released reports matching this verified contact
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
  JOIN public.patients pt ON pt.id = r.patient_id
  WHERE r.status = 'released'
    AND (
      (v_is_email AND pt.email IS NOT NULL AND lower(trim(pt.email)) = v_norm_email)
      OR (NOT v_is_email AND pt.phone IS NOT NULL AND right(regexp_replace(pt.phone, '\D', '', 'g'), 10) = v_norm_phone)
    );

  INSERT INTO public.audit_logs (action, entity_type, entity_id, details)
  VALUES (
    'report_downloaded',
    'report_access_challenges',
    v_challenge.id::text,
    jsonb_build_object(
      'mode', 'contact_otp',
      'contact_masked', v_challenge.contact_masked,
      'report_count', jsonb_array_length(v_reports)
    )
  );

  RETURN jsonb_build_object('ok', true, 'reports', v_reports);
END;
$$;

REVOKE ALL ON FUNCTION public.create_report_access_challenge_by_contact(text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.verify_report_access_challenge_by_contact(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_report_access_challenge_by_contact(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.verify_report_access_challenge_by_contact(text, text) TO service_role;
