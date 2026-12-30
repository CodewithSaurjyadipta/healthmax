-- =============================================================================
-- Phase 7 Integration Test: Session-Based Doctor Appointments & Queue Engine
-- =============================================================================
-- Runs inside BEGIN ... ROLLBACK so NO synthetic data ever persists.
-- Verifies:
--   1. Privilege revocation (anon/authenticated CANNOT execute guest booking RPC)
--   2. RLS enabled on doctor_session_templates, doctor_sessions, doctor_booking_idempotency
--   3. Session generation from recurring template skips duplicates
--   4. Shared capacity enforcement (e.g., max 25 -> 25 succeed, 26th rejected)
--   5. Online + walk-in bookings share the same capacity pool
--   6. Persistent idempotency (same key returns original ref; different payload rejected)
--   7. Serial numbers NEVER issued online (serial_no IS NULL on booking)
--   8. Serial issuance blocked if not arrived, unpaid, or cancelled
--   9. Serial issuance succeeds ONLY after BOTH arrival + payment verification
--  10. Serial issuance retry is idempotent (same serial returned)
--  11. Queue status transitions enforced strictly; cancellation frees session capacity
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_branch_id uuid;
  v_spec_id uuid;
  v_doc_id uuid;
  v_admin_id uuid := gen_random_uuid();
  v_tpl_id uuid;
  v_session_id uuid;
  v_session_date date := (timezone('Asia/Kolkata', now()))::date + 7;
  v_dow smallint;
  v_created integer;
  v_idem_key uuid := gen_random_uuid();
  v_res jsonb;
  v_res2 jsonb;
  v_appt_id uuid;
  v_appt_row public.doctor_appointments;
  v_appt_row2 public.doctor_appointments;
  v_walkin_row public.doctor_appointments;
  v_serial1 integer;
  v_serial2 integer;
  v_booked integer;
  i integer;
  v_blocked boolean;
BEGIN
  -- 1. Verify RLS is enabled on all new Phase 7 tables
  IF EXISTS (
    SELECT 1 FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename IN ('doctor_session_templates', 'doctor_sessions', 'doctor_booking_idempotency')
      AND rowsecurity = false
  ) THEN
    RAISE EXCEPTION 'FAIL: RLS not enabled on one or more Phase 7 tables';
  END IF;
  RAISE NOTICE 'PASS 1: RLS enabled on all Phase 7 tables';

  -- 2. Verify direct RPC privilege hardening
  IF has_function_privilege('anon', 'public.create_guest_doctor_booking(uuid,uuid,text,text,text,date,text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.create_guest_doctor_booking(uuid,uuid,text,text,text,date,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: anon or authenticated can execute create_guest_doctor_booking';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.create_guest_doctor_booking(uuid,uuid,text,text,text,date,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: service_role missing EXECUTE on create_guest_doctor_booking';
  END IF;
  RAISE NOTICE 'PASS 2: create_guest_doctor_booking restricted to service_role only';

  -- Setup ephemeral fixture rows (rolled back at end)
  INSERT INTO auth.users (id, email, aud, role, raw_user_meta_data, created_at, updated_at)
  VALUES (v_admin_id, 'phase7-test-admin@example.invalid', 'authenticated', 'authenticated', '{}'::jsonb, now(), now());
  INSERT INTO public.profiles (id, full_name, email, is_active)
  VALUES (v_admin_id, 'Test Admin', 'phase7-test-admin@example.invalid', true)
  ON CONFLICT (id) DO UPDATE SET is_active = true;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.branches (name, code, city, is_active, is_published)
  VALUES ('Phase 7 Test Branch', 'P7B', 'Kolkata', true, true)
  RETURNING id INTO v_branch_id;

  INSERT INTO public.specialities (name, is_active, is_published)
  VALUES ('Phase 7 Test Spec', true, true)
  RETURNING id INTO v_spec_id;

  INSERT INTO public.doctors (full_name, speciality_id, consultation_fee_inr, is_active, is_published)
  VALUES ('Dr. Phase Seven', v_spec_id, 600, true, true)
  RETURNING id INTO v_doc_id;

  INSERT INTO public.doctor_branch_assignments (doctor_id, branch_id, is_active)
  VALUES (v_doc_id, v_branch_id, true);

  v_dow := EXTRACT(DOW FROM v_session_date)::smallint;

  INSERT INTO public.doctor_session_templates (doctor_id, branch_id, day_of_week, start_time, max_bookings, effective_from, is_active)
  VALUES (v_doc_id, v_branch_id, v_dow, '17:00', 25, (timezone('Asia/Kolkata', now()))::date, true)
  RETURNING id INTO v_tpl_id;

  -- Simulate authenticated admin
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);

  -- 3. Generate sessions twice (idempotent, no duplicates)
  v_created := public.generate_doctor_sessions(v_session_date, v_session_date, v_doc_id, v_branch_id);
  IF v_created <> 1 THEN
    RAISE EXCEPTION 'FAIL: expected 1 generated session, got %', v_created;
  END IF;
  v_created := public.generate_doctor_sessions(v_session_date, v_session_date, v_doc_id, v_branch_id);
  IF v_created <> 0 THEN
    RAISE EXCEPTION 'FAIL: duplicate session generated (got %)', v_created;
  END IF;
  SELECT id INTO v_session_id FROM public.doctor_sessions WHERE doctor_id = v_doc_id AND session_date = v_session_date;
  RAISE NOTICE 'PASS 3: Session generation creates 1 occurrence and skips duplicates';

  -- Switch to postgres/service_role context for guest booking RPC
  RESET role;

  -- 4. First online booking + idempotent retry + payload-mismatch rejection
  v_res := public.create_guest_doctor_booking(
    v_idem_key, v_session_id, 'Patient One', '9876543210', NULL, NULL, 'male', 'Routine check'
  );
  IF v_res->>'appointment_ref' IS NULL THEN
    RAISE EXCEPTION 'FAIL: missing appointment_ref in guest booking response';
  END IF;
  IF (v_res ? 'serial_no') AND v_res->>'serial_no' IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL: online booking must NEVER assign serial_no';
  END IF;

  v_res2 := public.create_guest_doctor_booking(
    v_idem_key, v_session_id, 'Patient One', '9876543210', NULL, NULL, 'male', 'Routine check'
  );
  IF v_res2->>'appointment_ref' <> v_res->>'appointment_ref' THEN
    RAISE EXCEPTION 'FAIL: idempotent retry returned different ref';
  END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.create_guest_doctor_booking(
      v_idem_key, v_session_id, 'Different Name', '9876543210', NULL, NULL, 'male', 'Routine check'
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: idempotency key reuse with different payload was not rejected';
  END IF;
  RAISE NOTICE 'PASS 4: Online booking idempotency and no-online-serial enforced';

  -- 5. Fill remaining capacity using 23 more online + 1 walk-in (= 25 total), verify 26th rejected
  FOR i IN 2..24 LOOP
    PERFORM public.create_guest_doctor_booking(
      gen_random_uuid(), v_session_id, 'Patient ' || i, '9876543210', NULL, NULL, NULL, NULL
    );
  END LOOP;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);

  v_walkin_row := public.register_walkin_doctor_appointment(
    v_session_id, 'Walkin TwentyFive', '9876543211', NULL, NULL, 'female', 'Walk-in'
  );
  IF v_walkin_row.booking_source <> 'walk_in' OR v_walkin_row.serial_no IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL: walk-in must have booking_source=walk_in and serial_no=NULL';
  END IF;

  SELECT booked_count INTO v_booked FROM public.doctor_sessions WHERE id = v_session_id;
  IF v_booked <> 25 THEN
    RAISE EXCEPTION 'FAIL: expected booked_count=25, got %', v_booked;
  END IF;

  RESET role;
  v_blocked := false;
  BEGIN
    PERFORM public.create_guest_doctor_booking(
      gen_random_uuid(), v_session_id, 'Patient 26', '9876543212', NULL, NULL, NULL, NULL
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: 26th booking exceeded max_bookings=25';
  END IF;
  RAISE NOTICE 'PASS 5: Shared online+walk-in capacity (25 max) enforced strictly';

  -- 6. Serial issuance gating: blocked when not arrived, blocked when arrived but unpaid, allowed when both
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);

  SELECT id INTO v_appt_id FROM public.doctor_appointments WHERE appointment_ref = v_res->>'appointment_ref';

  -- Blocked: not arrived, unpaid
  v_blocked := false;
  BEGIN
    PERFORM public.issue_appointment_serial_number(v_appt_id);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: serial issued without arrival or payment';
  END IF;

  -- Confirm arrival -> status becomes awaiting_payment
  v_appt_row := public.confirm_appointment_arrival(v_appt_id);
  IF v_appt_row.arrived_at IS NULL OR v_appt_row.queue_status <> 'awaiting_payment' THEN
    RAISE EXCEPTION 'FAIL: arrival did not set arrived_at/awaiting_payment';
  END IF;

  -- Blocked: arrived, still unpaid
  v_blocked := false;
  BEGIN
    PERFORM public.issue_appointment_serial_number(v_appt_id);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: serial issued without payment verification';
  END IF;

  -- Verify payment -> issue serial -> retry returns SAME serial
  v_appt_row := public.verify_appointment_payment(v_appt_id, 'upi', 'UPI-TEST-001');
  IF v_appt_row.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'FAIL: payment verification did not mark paid';
  END IF;

  v_appt_row := public.issue_appointment_serial_number(v_appt_id);
  v_serial1 := v_appt_row.serial_no;
  IF v_serial1 <> 1 OR v_appt_row.queue_status <> 'waiting' THEN
    RAISE EXCEPTION 'FAIL: expected serial_no=1 and queue_status=waiting, got % / %', v_serial1, v_appt_row.queue_status;
  END IF;

  v_appt_row := public.issue_appointment_serial_number(v_appt_id);
  IF v_appt_row.serial_no <> v_serial1 THEN
    RAISE EXCEPTION 'FAIL: serial retry issued a different number';
  END IF;

  -- Second patient (walk-in) gets serial #2
  PERFORM public.confirm_appointment_arrival(v_walkin_row.id);
  PERFORM public.verify_appointment_payment(v_walkin_row.id, 'cash', NULL);
  v_appt_row2 := public.issue_appointment_serial_number(v_walkin_row.id);
  v_serial2 := v_appt_row2.serial_no;
  IF v_serial2 <> 2 THEN
    RAISE EXCEPTION 'FAIL: expected serial_no=2, got %', v_serial2;
  END IF;
  RAISE NOTICE 'PASS 6: Serial issuance gated by arrival+payment, sequential, and idempotent';

  -- 7. Queue transitions + invalid transition rejection + cancellation capacity release
  v_appt_row := public.update_appointment_queue_status(v_appt_id, 'in_consultation');
  IF v_appt_row.queue_status <> 'in_consultation' THEN
    RAISE EXCEPTION 'FAIL: transition waiting->in_consultation failed';
  END IF;
  v_appt_row := public.update_appointment_queue_status(v_appt_id, 'completed');
  IF v_appt_row.queue_status <> 'completed' THEN
    RAISE EXCEPTION 'FAIL: transition in_consultation->completed failed';
  END IF;

  -- Cannot cancel completed
  v_blocked := false;
  BEGIN
    PERFORM public.update_appointment_queue_status(v_appt_id, 'cancelled');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: completed appointment allowed cancellation';
  END IF;

  -- Cancel a waiting patient -> decrements booked_count from 25 to 24
  PERFORM public.update_appointment_queue_status(v_walkin_row.id, 'cancelled', 'Test cancellation');
  SELECT booked_count INTO v_booked FROM public.doctor_sessions WHERE id = v_session_id;
  IF v_booked <> 24 THEN
    RAISE EXCEPTION 'FAIL: expected booked_count=24 after cancel, got %', v_booked;
  END IF;
  RAISE NOTICE 'PASS 7: Queue transitions enforced and cancellation frees session capacity';
END $$;

ROLLBACK;
