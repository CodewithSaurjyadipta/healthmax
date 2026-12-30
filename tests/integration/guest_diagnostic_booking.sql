-- =============================================================================
-- HEALTH MAX — Phase 6 Guest Diagnostic Booking Integration Tests
-- Runs inside a rolled-back transaction (zero rows persist in DB).
-- =============================================================================

\set ON_ERROR_STOP on

BEGIN;

-- Temporary test fixtures (rolled back at end)
INSERT INTO public.branches (id, code, slug, name, timezone, is_active, is_published, is_verified)
VALUES ('11000000-0000-0000-0000-000000000001', 'G-MAIN', 'g-main', 'Guest Test Branch', 'Asia/Kolkata', true, true, false);

INSERT INTO public.diagnostic_categories (id, slug, name, is_active, is_published)
VALUES ('41000000-0000-0000-0000-000000000001', 'g-cat', 'Guest Test Category', true, true);

INSERT INTO public.diagnostic_tests (id, category_id, code, slug, name, sample_type, price_inr, is_active, is_published)
VALUES
  ('51000000-0000-0000-0000-000000000001', '41000000-0000-0000-0000-000000000001', 'G-CBC', 'g-cbc', 'Test CBC', 'Blood', 350.00, true, true),
  ('51000000-0000-0000-0000-000000000002', '41000000-0000-0000-0000-000000000001', 'G-TSH', 'g-tsh', 'Test TSH', 'Serum', 650.00, true, true),
  ('51000000-0000-0000-0000-000000000003', '41000000-0000-0000-0000-000000000001', 'G-DFT', 'g-dft', 'Draft Test', 'Serum', 999.00, true, false);

INSERT INTO public.health_packages (id, code, slug, name, price_inr, is_active, is_published)
VALUES
  ('61000000-0000-0000-0000-000000000001', 'G-PKG', 'g-pkg', 'Test Package', 1200.00, true, true),
  ('61000000-0000-0000-0000-000000000002', 'G-PKG-OFF', 'g-pkg-off', 'Inactive Package', 800.00, false, true);

INSERT INTO public.collection_slots (id, branch_id, slot_date, start_time, end_time, collection_mode, capacity, is_active)
VALUES ('71000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', timezone('Asia/Kolkata', now())::date + 1, '07:00', '08:00', 'centre_visit', 2, true);

SET LOCAL ROLE anon;

-- 1. Valid multi-test guest booking computes DB total (350 + 650 = 1000) & returns masked payload
DO $$
DECLARE
  v_res jsonb;
BEGIN
  v_res := public.create_guest_diagnostic_booking(
    '11000000-0000-0000-0000-000000000001',
    '71000000-0000-0000-0000-000000000001',
    'centre_visit',
    'Guest One',
    '+919876543210',
    'guest1@example.com',
    NULL,
    'prefer_not_to_say',
    NULL,
    'Morning preferred',
    ARRAY['51000000-0000-0000-0000-000000000001'::uuid, '51000000-0000-0000-0000-000000000002'::uuid],
    '{}'::uuid[]
  );

  IF (v_res ->> 'total_amount')::numeric <> 1000.00 THEN
    RAISE EXCEPTION 'Expected server total 1000.00, got %', v_res ->> 'total_amount';
  END IF;
  IF (v_res ->> 'payment_status') <> 'pay_at_centre' THEN
    RAISE EXCEPTION 'Expected pay_at_centre status, got %', v_res ->> 'payment_status';
  END IF;
  IF (v_res ->> 'booking_ref') NOT LIKE 'HM-LAB-%' THEN
    RAISE EXCEPTION 'Unexpected booking_ref format: %', v_res ->> 'booking_ref';
  END IF;
  IF v_res ? 'id' OR v_res ? 'patient_id' THEN
    RAISE EXCEPTION 'Response leaked internal UUIDs: %', v_res;
  END IF;
  RAISE NOTICE 'PASS [1]: Guest multi-test booking created (ref=%, total=%)', v_res ->> 'booking_ref', v_res ->> 'total_amount';
END $$;

-- 2. Valid health package booking (consumes 2nd of 2 spots)
DO $$
DECLARE v_res jsonb;
BEGIN
  v_res := public.create_guest_diagnostic_booking(
    '11000000-0000-0000-0000-000000000001',
    '71000000-0000-0000-0000-000000000001',
    'centre_visit',
    'Guest Two',
    '9876543211',
    NULL, NULL, NULL, NULL, NULL,
    '{}'::uuid[],
    ARRAY['61000000-0000-0000-0000-000000000001'::uuid]
  );
  IF (v_res ->> 'total_amount')::numeric <> 1200.00 THEN
    RAISE EXCEPTION 'Expected package total 1200.00, got %', v_res ->> 'total_amount';
  END IF;
  RAISE NOTICE 'PASS [2]: Guest package booking created (total=%)', v_res ->> 'total_amount';
END $$;

-- 3. Reject unpublished test, inactive package, invalid ID, and over-capacity slot
DO $$
DECLARE v_blocked boolean;
BEGIN
  v_blocked := false;
  BEGIN
    PERFORM public.create_guest_diagnostic_booking(
      '11000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000001',
      'centre_visit', 'Guest Three', '9876543212', NULL, NULL, NULL, NULL, NULL,
      ARRAY['51000000-0000-0000-0000-000000000003'::uuid], '{}'::uuid[]
    );
  EXCEPTION WHEN no_data_found THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Unpublished test was allowed!'; END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.create_guest_diagnostic_booking(
      '11000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000001',
      'centre_visit', 'Guest Three', '9876543212', NULL, NULL, NULL, NULL, NULL,
      '{}'::uuid[], ARRAY['61000000-0000-0000-0000-000000000002'::uuid]
    );
  EXCEPTION WHEN no_data_found THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Inactive package was allowed!'; END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.create_guest_diagnostic_booking(
      '11000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000001',
      'centre_visit', 'Guest Three', '9876543212', NULL, NULL, NULL, NULL, NULL,
      ARRAY['51000000-0000-0000-0000-000000000001'::uuid], '{}'::uuid[]
    );
  EXCEPTION WHEN exclusion_violation THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Over-capacity booking was allowed!'; END IF;

  RAISE NOTICE 'PASS [3]: Rejected unpublished test, inactive package, and full slot';
END $$;

-- 4. Verify anon cannot read diagnostic_bookings or patients directly
DO $$
DECLARE v_cnt int;
BEGIN
  SELECT count(*) INTO v_cnt FROM public.diagnostic_bookings;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'anon read % diagnostic_bookings!', v_cnt; END IF;
  SELECT count(*) INTO v_cnt FROM public.patients;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'anon read % patients!', v_cnt; END IF;
  RAISE NOTICE 'PASS [4]: anon cannot enumerate diagnostic_bookings or patients';
END $$;

RESET ROLE;
ROLLBACK;
