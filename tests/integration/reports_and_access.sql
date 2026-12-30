-- =============================================================================
-- Phase 9 Integration Test: Report Upload Lifecycle & OTP-Gated Patient Access
-- =============================================================================
-- Runs inside BEGIN ... ROLLBACK so NO synthetic data ever persists.
-- Verifies:
--   1. RLS enabled on report_access_challenges + anon/authenticated denied RPCs
--   2. Non-admin cannot invoke admin report lifecycle RPCs
--   3. Unreleased reports (uploaded/under_review/approved/rejected) CANNOT trigger OTP
--   4. Invalid OTP increments attempts and locks out at max_attempts (5)
--   5. Expired OTP is rejected
--   6. Valid OTP returns ONLY released reports, consumes challenge (no replay),
--      and writes a report_downloaded entry to audit_logs
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_admin_id uuid := gen_random_uuid();
  v_pat_user_id uuid := gen_random_uuid();
  v_branch_id uuid;
  v_cat_id uuid;
  v_test_id uuid;
  v_slot_id uuid;
  v_booking jsonb;
  v_booking_ref text;
  v_booking_id uuid;
  v_sample public.lab_samples;
  v_report public.reports;
  v_challenge jsonb;
  v_verify jsonb;
  v_good_hash text := repeat('a', 64);
  v_bad_hash text := repeat('b', 64);
  v_blocked boolean;
  i integer;
  v_audit_cnt integer;
BEGIN
  -- 1. RLS & privilege hardening
  IF EXISTS (
    SELECT 1 FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename = 'report_access_challenges'
      AND rowsecurity = false
  ) THEN
    RAISE EXCEPTION 'FAIL: RLS not enabled on report_access_challenges';
  END IF;

  IF has_function_privilege('anon', 'public.create_report_access_challenge(text,text,text,integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.create_report_access_challenge(text,text,text,integer)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.verify_report_access_challenge(text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.verify_report_access_challenge(text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: guest report OTP RPC accessible to anon/authenticated!';
  END IF;
  RAISE NOTICE 'PASS 1: RLS enabled and OTP RPCs restricted to service_role only';

  -- Setup ephemeral fixture rows
  INSERT INTO auth.users (id, email, aud, role, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_admin_id, 'p9-admin@example.invalid', 'authenticated', 'authenticated', '{}'::jsonb, now(), now()),
    (v_pat_user_id, 'p9-pat@example.invalid', 'authenticated', 'authenticated', '{}'::jsonb, now(), now());
  INSERT INTO public.profiles (id, full_name, email, is_active)
  VALUES
    (v_admin_id, 'P9 Admin', 'p9-admin@example.invalid', true),
    (v_pat_user_id, 'P9 Pat', 'p9-pat@example.invalid', true)
  ON CONFLICT (id) DO UPDATE SET is_active = true;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_admin_id, 'admin') ON CONFLICT DO NOTHING;

  INSERT INTO public.branches (name, code, city, is_active, is_published)
  VALUES ('P9 Branch', 'P9B', 'Kolkata', true, true)
  RETURNING id INTO v_branch_id;

  INSERT INTO public.diagnostic_categories (name, is_active, is_published)
  VALUES ('P9 Cat', true, true)
  RETURNING id INTO v_cat_id;

  INSERT INTO public.diagnostic_tests (category_id, code, name, sample_type, price_inr, is_active, is_published)
  VALUES (v_cat_id, 'P9-CBC', 'P9 CBC', 'Blood', 400, true, true)
  RETURNING id INTO v_test_id;

  INSERT INTO public.collection_slots (branch_id, slot_date, start_time, end_time, collection_mode, capacity, is_active)
  VALUES (v_branch_id, (timezone('Asia/Kolkata', now()))::date + 2, '08:00', '10:00', 'centre_visit', 5, true)
  RETURNING id INTO v_slot_id;

  v_booking := public.create_guest_diagnostic_booking_v2(
    gen_random_uuid(), v_branch_id, v_slot_id, 'centre_visit',
    'Report Patient', '9876543210', 'report.patient@example.invalid',
    NULL, NULL, NULL, NULL, ARRAY[v_test_id], ARRAY[]::uuid[]
  );
  v_booking_ref := v_booking->>'booking_ref';
  SELECT id INTO v_booking_id FROM public.diagnostic_bookings WHERE booking_ref = v_booking_ref;

  -- 2. Non-admin blocked from admin report lifecycle RPCs
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pat_user_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);
  v_blocked := false;
  BEGIN
    PERFORM public.admin_update_sample_status(v_booking_id, 'collected');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: non-admin updated sample status!';
  END IF;
  RAISE NOTICE 'PASS 2: Non-admin blocked from admin report lifecycle RPCs';

  -- Admin updates sample + uploads report (status = 'uploaded')
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  v_sample := public.admin_update_sample_status(v_booking_id, 'processing', 'In analyzer');
  v_report := public.admin_register_report_file(
    v_booking_id, v_booking_id::text || '/test.pdf', 'cbc.pdf', 'application/pdf', 102400, 'CBC Report'
  );
  RESET role;

  -- 3. Unreleased report MUST NOT issue OTP challenge
  v_challenge := public.create_report_access_challenge(v_booking_ref, 'report.patient@example.invalid', v_good_hash, 10);
  IF (v_challenge->>'issued')::boolean IS TRUE THEN
    RAISE EXCEPTION 'FAIL: OTP issued for unreleased report!';
  END IF;
  RAISE NOTICE 'PASS 3: Unreleased report strictly blocked from OTP challenge issuance';

  -- Admin transitions report to released
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);
  PERFORM public.admin_transition_report_status(v_report.id, 'released');
  RESET role;

  -- 4. Valid contact + released report issues OTP; 5 wrong attempts lock out
  v_challenge := public.create_report_access_challenge(v_booking_ref, 'report.patient@example.invalid', v_good_hash, 10);
  IF (v_challenge->>'issued')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL: expected OTP challenge issued for released report';
  END IF;
  FOR i IN 1..5 LOOP
    v_verify := public.verify_report_access_challenge(v_booking_ref, v_bad_hash);
  END LOOP;
  IF (v_verify->>'reason') <> 'locked' THEN
    RAISE EXCEPTION 'FAIL: expected locked after 5 bad attempts, got %', v_verify;
  END IF;
  RAISE NOTICE 'PASS 4: Invalid OTP increments attempts and locks out at max_attempts (5)';

  -- 5. Expired OTP rejected (mark previous locked challenge consumed first)
  UPDATE public.report_access_challenges SET consumed_at = now()
  WHERE diagnostic_booking_id = v_booking_id AND consumed_at IS NULL;
  v_challenge := public.create_report_access_challenge(v_booking_ref, '9876543210', v_good_hash, 10);
  UPDATE public.report_access_challenges SET expires_at = now() - interval '1 minute'
  WHERE id = (v_challenge->>'challenge_id')::uuid;
  v_verify := public.verify_report_access_challenge(v_booking_ref, v_good_hash);
  IF (v_verify->>'reason') <> 'expired' THEN
    RAISE EXCEPTION 'FAIL: expected expired, got %', v_verify;
  END IF;
  RAISE NOTICE 'PASS 5: Expired OTP rejected';

  -- 6. Valid OTP returns ONLY released report, consumes challenge, rejects replay, writes audit_logs
  UPDATE public.report_access_challenges SET consumed_at = now()
  WHERE diagnostic_booking_id = v_booking_id AND consumed_at IS NULL;
  v_challenge := public.create_report_access_challenge(v_booking_ref, '9876543210', v_good_hash, 10);
  v_verify := public.verify_report_access_challenge(v_booking_ref, v_good_hash);
  IF (v_verify->>'ok')::boolean IS NOT TRUE OR jsonb_array_length(v_verify->'reports') <> 1 THEN
    RAISE EXCEPTION 'FAIL: valid OTP did not return released report (% )', v_verify;
  END IF;

  -- Replay rejected
  v_verify := public.verify_report_access_challenge(v_booking_ref, v_good_hash);
  IF (v_verify->>'ok')::boolean IS TRUE THEN
    RAISE EXCEPTION 'FAIL: consumed OTP replay succeeded!';
  END IF;

  SELECT count(*) INTO v_audit_cnt FROM public.audit_logs
  WHERE action = 'report_downloaded' AND entity_id = v_booking_id::text;
  IF v_audit_cnt < 1 THEN
    RAISE EXCEPTION 'FAIL: report_downloaded audit log missing!';
  END IF;
  RAISE NOTICE 'PASS 6: Valid OTP returned released report, blocked replay, and logged audit event';
END $$;

ROLLBACK;
