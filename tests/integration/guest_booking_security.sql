-- =============================================================================
-- HEALTH MAX — Phase 6.1 Security, Idempotency & Rate-Limit Integration Tests
-- Runs inside a rolled-back transaction (zero rows persist in DB).
-- =============================================================================

\set ON_ERROR_STOP on

BEGIN;

-- 1. Verify RLS on new internal security tables
DO $$
DECLARE v_unprotected int;
BEGIN
  SELECT count(*) INTO v_unprotected
  FROM pg_tables
  WHERE schemaname = 'public'
    AND tablename IN ('guest_booking_idempotency', 'guest_booking_rate_limits')
    AND rowsecurity = false;

  IF v_unprotected > 0 THEN
    RAISE EXCEPTION 'Security tables missing RLS!';
  END IF;
  RAISE NOTICE 'PASS [1]: guest_booking_idempotency and guest_booking_rate_limits have RLS enabled';
END $$;

-- 2. Verify anon and authenticated CANNOT directly execute privileged booking/rate-limit RPCs
DO $$
BEGIN
  IF has_function_privilege('anon', 'public.create_guest_diagnostic_booking(uuid,uuid,public.collection_mode,text,text,text,date,text,text,text,uuid[],uuid[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on legacy create_guest_diagnostic_booking!';
  END IF;
  IF has_function_privilege('authenticated', 'public.create_guest_diagnostic_booking(uuid,uuid,public.collection_mode,text,text,text,date,text,text,text,uuid[],uuid[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated still has EXECUTE on legacy create_guest_diagnostic_booking!';
  END IF;
  IF has_function_privilege('anon', 'public.create_guest_diagnostic_booking_v2(uuid,uuid,uuid,public.collection_mode,text,text,text,date,text,text,text,uuid[],uuid[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon has EXECUTE on create_guest_diagnostic_booking_v2!';
  END IF;
  IF has_function_privilege('authenticated', 'public.create_guest_diagnostic_booking_v2(uuid,uuid,uuid,public.collection_mode,text,text,text,date,text,text,text,uuid[],uuid[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated has EXECUTE on create_guest_diagnostic_booking_v2!';
  END IF;
  IF has_function_privilege('anon', 'public.check_and_increment_booking_rate_limit(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon has EXECUTE on rate limit RPC!';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.create_guest_diagnostic_booking_v2(uuid,uuid,uuid,public.collection_mode,text,text,text,date,text,text,text,uuid[],uuid[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role missing EXECUTE on create_guest_diagnostic_booking_v2!';
  END IF;
  RAISE NOTICE 'PASS [2]: Direct RPC execution revoked from anon/authenticated and granted to service_role only';
END $$;

-- Ephemeral test fixtures
INSERT INTO public.branches (id, code, name, timezone, is_active, is_published, is_verified)
VALUES ('12000000-0000-0000-0000-000000000001', 'S-MAIN', 'Sec Test Branch', 'Asia/Kolkata', true, true, false);
INSERT INTO public.diagnostic_categories (id, name, is_active, is_published)
VALUES ('42000000-0000-0000-0000-000000000001', 'Sec Cat', true, true);
INSERT INTO public.diagnostic_tests (id, category_id, code, name, sample_type, price_inr, is_active, is_published)
VALUES
  ('52000000-0000-0000-0000-000000000001', '42000000-0000-0000-0000-000000000001', 'S-CBC', 'Sec CBC', 'Blood', 400.00, true, true),
  ('52000000-0000-0000-0000-000000000002', '42000000-0000-0000-0000-000000000001', 'S-TSH', 'Sec TSH', 'Serum', 600.00, true, true);
INSERT INTO public.collection_slots (id, branch_id, slot_date, start_time, end_time, collection_mode, capacity, is_active)
VALUES ('72000000-0000-0000-0000-000000000001', '12000000-0000-0000-0000-000000000001', timezone('Asia/Kolkata', now())::date + 1, '08:00', '09:00', 'centre_visit', 2, true);

-- 3. Rate limiting (limit 2 per 60s window)
DO $$
DECLARE
  v_ok boolean;
BEGIN
  SELECT public.check_and_increment_booking_rate_limit('ip:testbucket_hash_001', 2, 60) INTO v_ok;
  IF NOT v_ok THEN RAISE EXCEPTION '1st request should succeed'; END IF;
  SELECT public.check_and_increment_booking_rate_limit('ip:testbucket_hash_001', 2, 60) INTO v_ok;
  IF NOT v_ok THEN RAISE EXCEPTION '2nd request should succeed'; END IF;
  SELECT public.check_and_increment_booking_rate_limit('ip:testbucket_hash_001', 2, 60) INTO v_ok;
  IF v_ok THEN RAISE EXCEPTION '3rd request should be rate limited!'; END IF;

  -- Simulate window expiry -> resets cleanly
  UPDATE public.guest_booking_rate_limits
  SET expires_at = timezone('utc', now()) - interval '1 second'
  WHERE bucket_key = 'ip:testbucket_hash_001';

  SELECT public.check_and_increment_booking_rate_limit('ip:testbucket_hash_001', 2, 60) INTO v_ok;
  IF NOT v_ok THEN RAISE EXCEPTION 'Request after expired window should succeed!'; END IF;

  RAISE NOTICE 'PASS [3]: Rate limiting blocks excess requests and resets after window expiry';
END $$;

-- 4. Persistent Idempotency: same key + same payload returns original booking; slot incremented ONCE
DO $$
DECLARE
  v_key uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_r1 jsonb;
  v_r2 jsonb;
  v_cnt int;
  v_confirmed int;
  v_mismatch boolean := false;
BEGIN
  v_r1 := public.create_guest_diagnostic_booking_v2(
    v_key,
    '12000000-0000-0000-0000-000000000001',
    '72000000-0000-0000-0000-000000000001',
    'centre_visit',
    'Retry Guest',
    '+919876543210',
    NULL, NULL, NULL, NULL, NULL,
    ARRAY['52000000-0000-0000-0000-000000000001'::uuid],
    '{}'::uuid[]
  );

  v_r2 := public.create_guest_diagnostic_booking_v2(
    v_key,
    '12000000-0000-0000-0000-000000000001',
    '72000000-0000-0000-0000-000000000001',
    'centre_visit',
    'Retry Guest',
    '+919876543210',
    NULL, NULL, NULL, NULL, NULL,
    ARRAY['52000000-0000-0000-0000-000000000001'::uuid],
    '{}'::uuid[]
  );

  IF (v_r1 ->> 'booking_ref') <> (v_r2 ->> 'booking_ref') THEN
    RAISE EXCEPTION 'Idempotent retry returned different ref: % vs %', v_r1 ->> 'booking_ref', v_r2 ->> 'booking_ref';
  END IF;

  SELECT count(*) INTO v_cnt FROM public.diagnostic_bookings WHERE branch_id = '12000000-0000-0000-0000-000000000001';
  SELECT confirmed_count INTO v_confirmed FROM public.collection_slots WHERE id = '72000000-0000-0000-0000-000000000001';

  IF v_cnt <> 1 OR v_confirmed <> 1 THEN
    RAISE EXCEPTION 'Expected 1 booking and confirmed_count=1, got bookings=%, confirmed=%', v_cnt, v_confirmed;
  END IF;

  -- Same key with DIFFERENT payload MUST fail
  BEGIN
    PERFORM public.create_guest_diagnostic_booking_v2(
      v_key,
      '12000000-0000-0000-0000-000000000001',
      '72000000-0000-0000-0000-000000000001',
      'centre_visit',
      'Different Guest',
      '+919876543210',
      NULL, NULL, NULL, NULL, NULL,
      ARRAY['52000000-0000-0000-0000-000000000002'::uuid],
      '{}'::uuid[]
    );
  EXCEPTION WHEN invalid_parameter_value THEN
    v_mismatch := true;
  END;

  IF NOT v_mismatch THEN
    RAISE EXCEPTION 'Reusing idempotency key with different payload was allowed!';
  END IF;

  RAISE NOTICE 'PASS [4]: Idempotent retry returns original ref (%), increments slot ONCE, rejects mismatched payload', v_r1 ->> 'booking_ref';
END $$;

ROLLBACK;
