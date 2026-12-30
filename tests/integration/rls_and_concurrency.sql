-- =============================================================================
-- HEALTH MAX — Phase 2 Database, RLS, Storage & Concurrency Integration Tests
-- Runs against the local Docker PostgreSQL instance inside a single transaction
-- and rolls back cleanly at the end.
-- =============================================================================

\set ON_ERROR_STOP on

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Verify RLS is enabled on ALL 30 public tables
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_unprotected int;
  v_total int;
BEGIN
  SELECT count(*) INTO v_total
  FROM pg_tables WHERE schemaname = 'public';

  SELECT count(*) INTO v_unprotected
  FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = false;

  IF v_total < 30 THEN
    RAISE EXCEPTION 'Expected at least 30 public tables, found %', v_total;
  END IF;

  IF v_unprotected > 0 THEN
    RAISE EXCEPTION 'Found % public tables WITHOUT RLS enabled!', v_unprotected;
  END IF;
  RAISE NOTICE 'PASS [1]: All % public tables have RLS enabled', v_total;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Verify private diagnostic-reports storage bucket configuration
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_bucket record;
BEGIN
  SELECT * INTO v_bucket FROM storage.buckets WHERE id = 'diagnostic-reports';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bucket diagnostic-reports missing';
  END IF;
  IF v_bucket.public IS TRUE THEN
    RAISE EXCEPTION 'Bucket diagnostic-reports MUST be private';
  END IF;
  IF v_bucket.file_size_limit <> 15728640 THEN
    RAISE EXCEPTION 'Unexpected file_size_limit: %', v_bucket.file_size_limit;
  END IF;
  RAISE NOTICE 'PASS [2]: Storage bucket diagnostic-reports is private (15 MiB limit)';
END $$;

-- ---------------------------------------------------------------------------
-- 2b. Ephemeral in-transaction test fixtures (ALWAYS rolled back at end)
-- ---------------------------------------------------------------------------
INSERT INTO public.branches (id, code, name, timezone, is_active, is_published, is_verified)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'T-MAIN', 'Test Main Branch', 'Asia/Kolkata', true, true, false),
  ('10000000-0000-0000-0000-000000000002', 'T-DRAFT', 'Test Draft Branch', 'Asia/Kolkata', true, false, false);

INSERT INTO public.specialities (id, name, is_active, is_published)
VALUES
  ('20000000-0000-0000-0000-000000000001', 'Test General Medicine', true, true),
  ('20000000-0000-0000-0000-000000000002', 'Test Cardiology', true, true);

INSERT INTO public.doctors (id, speciality_id, full_name, consultation_fee_inr, is_active, is_published, is_verified)
VALUES
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Test Doctor 1', 700.00, true, true, false),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'Test Doctor 2', 950.00, true, true, false),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'Test Doctor Draft', 600.00, true, false, false);

INSERT INTO public.doctor_branch_assignments (doctor_id, branch_id, consultation_fee_override_inr, is_active)
VALUES
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', NULL, true),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 1000.00, true);

INSERT INTO public.doctor_schedules (doctor_id, branch_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)
SELECT '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', d::smallint, '09:00'::time, '14:00'::time, 15, true
FROM generate_series(1, 6) AS d;

INSERT INTO public.diagnostic_categories (id, name, is_active, is_published)
VALUES ('40000000-0000-0000-0000-000000000001', 'Test Category', true, true);

INSERT INTO public.diagnostic_tests (id, category_id, code, name, sample_type, price_inr, is_active, is_published)
VALUES
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'T-CBC', 'Test CBC', 'Blood', 350.00, true, true),
  ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', 'T-TSH', 'Test TSH', 'Serum', 650.00, true, true),
  ('50000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000001', 'T-LIP', 'Test Lipid', 'Serum', 550.00, true, true),
  ('50000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000001', 'T-HBA', 'Test HbA1c', 'Blood', 500.00, true, true),
  ('50000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000001', 'T-DFT', 'Test Draft', 'Serum', 999.00, true, false);

INSERT INTO public.health_packages (id, code, name, price_inr, is_active, is_published)
VALUES ('60000000-0000-0000-0000-000000000001', 'T-PKG', 'Test Package', 1300.00, true, true);

INSERT INTO public.collection_slots (branch_id, slot_date, start_time, end_time, collection_mode, capacity, is_active)
VALUES ('10000000-0000-0000-0000-000000000001', timezone('Asia/Kolkata', now())::date + 1, '07:00', '09:00', 'home_collection', 2, true);

-- ---------------------------------------------------------------------------
-- 3. Verify public (anon) RLS only exposes published + active catalogue rows
-- ---------------------------------------------------------------------------
SET LOCAL ROLE anon;
DO $$
DECLARE
  v_branches int;
  v_doctors int;
  v_tests int;
  v_packages int;
BEGIN
  SELECT count(*) INTO v_branches FROM public.branches;
  SELECT count(*) INTO v_doctors FROM public.doctors;
  SELECT count(*) INTO v_tests FROM public.diagnostic_tests;
  SELECT count(*) INTO v_packages FROM public.health_packages;

  IF v_branches <> 1 THEN RAISE EXCEPTION 'anon branches expected 1, got %', v_branches; END IF;
  IF v_doctors <> 2 THEN RAISE EXCEPTION 'anon doctors expected 2, got %', v_doctors; END IF;
  IF v_tests <> 4 THEN RAISE EXCEPTION 'anon diagnostic_tests expected 4, got %', v_tests; END IF;
  IF v_packages <> 1 THEN RAISE EXCEPTION 'anon health_packages expected 1, got %', v_packages; END IF;

  RAISE NOTICE 'PASS [3]: anon sees only published rows (branches=%, doctors=%, tests=%, packages=%)',
    v_branches, v_doctors, v_tests, v_packages;
END $$;
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 4. Create synthetic auth users (trigger auto-assigns patient role ONLY)
-- ---------------------------------------------------------------------------
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('90000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin.test@healthmax.example', 'x', now(), '{}', '{"full_name":"Admin Test"}', now(), now()),
  ('90000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reception.test@healthmax.example', 'x', now(), '{}', '{"full_name":"Reception Test"}', now(), now()),
  ('90000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'doc1.test@healthmax.example', 'x', now(), '{}', '{"full_name":"Doc1 Test"}', now(), now()),
  ('90000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'patA.test@healthmax.example', 'x', now(), '{}', '{"full_name":"Patient A"}', now(), now()),
  ('90000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'patB.test@healthmax.example', 'x', now(), '{}', '{"full_name":"Patient B"}', now(), now());

-- Grant staff roles as superuser (bootstrap) and link Doctor 1
INSERT INTO public.user_roles (user_id, role) VALUES
  ('90000000-0000-0000-0000-000000000001', 'admin'),
  ('90000000-0000-0000-0000-000000000002', 'receptionist'),
  ('90000000-0000-0000-0000-000000000003', 'doctor');

UPDATE public.doctors SET profile_id = '90000000-0000-0000-0000-000000000003'
WHERE id = '30000000-0000-0000-0000-000000000001';

-- Verify signup trigger gave Patient A ONLY the patient role
DO $$
DECLARE v_roles text[];
BEGIN
  SELECT array_agg(role::text) INTO v_roles FROM public.user_roles
  WHERE user_id = '90000000-0000-0000-0000-000000000004';
  IF v_roles <> ARRAY['patient'] THEN
    RAISE EXCEPTION 'Expected only patient role on signup, got %', v_roles;
  END IF;
  RAISE NOTICE 'PASS [4]: Self-signup assigns patient role only';
END $$;

-- ---------------------------------------------------------------------------
-- 5. Receptionist creates walk-in patient without auth, then links Patient A
-- ---------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000002","role":"authenticated"}', true);

INSERT INTO public.patients (id, full_name, phone)
VALUES ('80000000-0000-0000-0000-000000000001', 'Walk-In Patient A', '+919000000001');
INSERT INTO public.patients (id, full_name, phone)
VALUES ('80000000-0000-0000-0000-000000000002', 'Walk-In Patient B', '+919000000002');

SELECT public.link_patient_profile('80000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000004');
SELECT public.link_patient_profile('80000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000005');
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 6. Patient A cannot self-elevate role or call assign_user_role
-- ---------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

DO $$
DECLARE v_failed boolean := false;
BEGIN
  BEGIN
    INSERT INTO public.user_roles (user_id, role)
    VALUES ('90000000-0000-0000-0000-000000000004', 'admin');
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Patient was able to self-insert admin role!'; END IF;

  v_failed := false;
  BEGIN
    PERFORM public.assign_user_role('90000000-0000-0000-0000-000000000004', 'admin');
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'Patient was able to call assign_user_role!'; END IF;

  RAISE NOTICE 'PASS [6]: Patient blocked from role self-elevation';
END $$;

-- ---------------------------------------------------------------------------
-- 7. Session-based doctor appointments, duplicate rejection & capacity isolation
-- ---------------------------------------------------------------------------
RESET ROLE;
DO $$
DECLARE
  v_session_a uuid;
  v_session_b uuid;
  v_session_date date := (timezone('Asia/Kolkata', now()))::date + 10;
  v_r1 jsonb;
  v_r2 jsonb;
  v_r3 jsonb;
  v_dup_session boolean := false;
  v_full boolean := false;
  v_cnt integer;
BEGIN
  -- Verify legacy individual-timeslot RPC is revoked from anon and authenticated
  IF has_function_privilege('anon', 'public.book_doctor_appointment(uuid,uuid,uuid,timestamptz,timestamptz,text,public.payment_state)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.book_doctor_appointment(uuid,uuid,uuid,timestamptz,timestamptz,text,public.payment_state)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Legacy book_doctor_appointment must be revoked from anon/authenticated';
  END IF;

  -- Create two independent dated sessions for Doctor 2 (override fee = 1000.00)
  INSERT INTO public.doctor_sessions (doctor_id, branch_id, session_date, start_time, max_bookings, status)
  VALUES ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', v_session_date, '17:00', 2, 'scheduled')
  RETURNING id INTO v_session_a;

  INSERT INTO public.doctor_sessions (doctor_id, branch_id, session_date, start_time, max_bookings, status)
  VALUES ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', v_session_date + 1, '10:00', 1, 'scheduled')
  RETURNING id INTO v_session_b;

  -- Duplicate dated session (same doctor, branch, date, start_time) MUST be rejected
  BEGIN
    INSERT INTO public.doctor_sessions (doctor_id, branch_id, session_date, start_time, max_bookings, status)
    VALUES ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', v_session_date, '17:00', 10, 'scheduled');
  EXCEPTION WHEN unique_violation THEN
    v_dup_session := true;
  END;
  IF NOT v_dup_session THEN
    RAISE EXCEPTION 'Duplicate dated consultation session was allowed!';
  END IF;

  -- Multiple patients CAN share session A (capacity = 2), using server override fee 1000.00
  v_r1 := public.create_guest_doctor_booking(gen_random_uuid(), v_session_a, 'Session Patient 1', '9876543210');
  v_r2 := public.create_guest_doctor_booking(gen_random_uuid(), v_session_a, 'Session Patient 2', '9876543211');
  IF (v_r1->>'consultation_fee_inr')::numeric <> 1000.00 THEN
    RAISE EXCEPTION 'Expected branch override fee 1000.00, got %', v_r1->>'consultation_fee_inr';
  END IF;
  IF v_r1->>'appointment_ref' = v_r2->>'appointment_ref' THEN
    RAISE EXCEPTION 'Duplicate appointment_ref generated in shared session';
  END IF;

  -- 3rd booking in session A MUST be rejected (capacity 2 exceeded)
  BEGIN
    PERFORM public.create_guest_doctor_booking(gen_random_uuid(), v_session_a, 'Session Patient 3', '9876543212');
  EXCEPTION WHEN exclusion_violation THEN
    v_full := true;
  END;
  IF NOT v_full THEN
    RAISE EXCEPTION 'Session A capacity (2) exceeded without error!';
  END IF;

  -- Independent capacity: session B (capacity = 1) still accepts 1 booking
  v_r3 := public.create_guest_doctor_booking(gen_random_uuid(), v_session_b, 'Session B Patient 1', '9876543213');
  SELECT booked_count INTO v_cnt FROM public.doctor_sessions WHERE id = v_session_b;
  IF v_cnt <> 1 OR v_r3->>'appointment_ref' IS NULL THEN
    RAISE EXCEPTION 'Session B independent capacity check failed';
  END IF;

  RAISE NOTICE 'PASS [7]: Session-based sharing, duplicate session rejection, independent capacity & legacy RPC revocation verified';
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000004","role":"authenticated"}', true);

-- ---------------------------------------------------------------------------
-- 8. Diagnostic slot capacity + price snapshot + cancellation release
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_slot_id uuid;
  v_b1 public.diagnostic_bookings;
  v_b2 public.diagnostic_bookings;
  v_b3 public.diagnostic_bookings;
  v_full boolean := false;
  v_snap numeric(12, 2);
BEGIN
  SELECT id INTO v_slot_id FROM public.collection_slots
  WHERE branch_id = '10000000-0000-0000-0000-000000000001'
    AND collection_mode = 'home_collection'
  ORDER BY slot_date LIMIT 1;

  -- Home collection capacity is 2
  SELECT * INTO v_b1 FROM public.book_diagnostic_tests(
    '10000000-0000-0000-0000-000000000001',
    '80000000-0000-0000-0000-000000000001',
    v_slot_id,
    'home_collection',
    ARRAY['50000000-0000-0000-0000-000000000001'::uuid, '50000000-0000-0000-0000-000000000002'::uuid]
  );
  IF v_b1.total_amount <> 1000.00 THEN
    RAISE EXCEPTION 'Expected CBC(350)+TSH(650)=1000.00, got %', v_b1.total_amount;
  END IF;

  SELECT * INTO v_b2 FROM public.book_diagnostic_tests(
    '10000000-0000-0000-0000-000000000001',
    '80000000-0000-0000-0000-000000000001',
    v_slot_id,
    'home_collection',
    ARRAY[]::uuid[],
    ARRAY['60000000-0000-0000-0000-000000000001'::uuid]
  );

  -- 3rd booking MUST fail (capacity 2 exceeded)
  BEGIN
    PERFORM public.book_diagnostic_tests(
      '10000000-0000-0000-0000-000000000001',
      '80000000-0000-0000-0000-000000000001',
      v_slot_id,
      'home_collection',
      ARRAY['50000000-0000-0000-0000-000000000001'::uuid]
    );
  EXCEPTION WHEN exclusion_violation THEN
    v_full := true;
  END;
  IF NOT v_full THEN RAISE EXCEPTION 'Slot capacity exceeded without error!'; END IF;

  -- Cancel booking 1 -> capacity released -> booking 3 succeeds!
  PERFORM public.cancel_diagnostic_booking(v_b1.id, 'Test cancel');
  SELECT * INTO v_b3 FROM public.book_diagnostic_tests(
    '10000000-0000-0000-0000-000000000001',
    '80000000-0000-0000-0000-000000000001',
    v_slot_id,
    'home_collection',
    ARRAY['50000000-0000-0000-0000-000000000001'::uuid]
  );

  SELECT unit_price_inr INTO v_snap FROM public.diagnostic_booking_items
  WHERE diagnostic_booking_id = v_b1.id AND diagnostic_test_id = '50000000-0000-0000-0000-000000000001';
  IF v_snap <> 350.00 THEN RAISE EXCEPTION 'Expected price snapshot 350.00, got %', v_snap; END IF;

  RAISE NOTICE 'PASS [8]: Diagnostic slot capacity, snapshots & cancel release verified';
END $$;
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 9. Cross-patient report & record isolation + released-only report access
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_b_id uuid;
  v_cnt int;
BEGIN
  SELECT id INTO v_b_id FROM public.diagnostic_bookings WHERE patient_id = '80000000-0000-0000-0000-000000000001' LIMIT 1;

  INSERT INTO public.reports (id, diagnostic_booking_id, patient_id, branch_id, title, status)
  VALUES ('70000000-0000-0000-0000-000000000001', v_b_id, '80000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Draft Report', 'uploaded');

  INSERT INTO public.reports (id, diagnostic_booking_id, patient_id, branch_id, title, status, approved_by, released_at)
  VALUES ('70000000-0000-0000-0000-000000000002', v_b_id, '80000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Released Report', 'released', '90000000-0000-0000-0000-000000000001', now());

  -- Patient A sees ONLY released report (1 of 2)
  PERFORM set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO v_cnt FROM public.reports;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'Patient A should see 1 released report, got %', v_cnt; END IF;

  -- Patient B sees 0 reports and 0 Patient A records
  PERFORM set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000005","role":"authenticated"}', true);
  SELECT count(*) INTO v_cnt FROM public.reports;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'Patient B should see 0 reports, got %', v_cnt; END IF;
  SELECT count(*) INTO v_cnt FROM public.diagnostic_bookings;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'Patient B should see 0 bookings, got %', v_cnt; END IF;

  EXECUTE 'RESET ROLE';
  RAISE NOTICE 'PASS [9]: Cross-patient isolation and released-only report access verified';
END $$;

-- ---------------------------------------------------------------------------
-- 10. Deactivated user loses access immediately
-- ---------------------------------------------------------------------------
UPDATE public.profiles SET is_active = false WHERE id = '90000000-0000-0000-0000-000000000004';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
DO $$
DECLARE v_cnt int;
BEGIN
  SELECT count(*) INTO v_cnt FROM public.reports;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'Deactivated patient still sees % reports!', v_cnt; END IF;
  RAISE NOTICE 'PASS [10]: Deactivated user loses report access immediately';
END $$;
RESET ROLE;

-- ---------------------------------------------------------------------------
-- 11. Duplicate webhook idempotency check
-- ---------------------------------------------------------------------------
DO $$
DECLARE v_dup boolean := false;
BEGIN
  INSERT INTO public.payment_events (provider, gateway_event_id, event_type)
  VALUES ('razorpay', 'evt_demo_001', 'payment.captured');
  BEGIN
    INSERT INTO public.payment_events (provider, gateway_event_id, event_type)
    VALUES ('razorpay', 'evt_demo_001', 'payment.captured');
  EXCEPTION WHEN unique_violation THEN
    v_dup := true;
  END;
  IF NOT v_dup THEN RAISE EXCEPTION 'Duplicate webhook event was allowed!'; END IF;
  RAISE NOTICE 'PASS [11]: Duplicate webhook event rejected by unique constraint';
END $$;

ROLLBACK;
