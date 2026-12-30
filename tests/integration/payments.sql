-- =============================================================================
-- Phase 8 Integration Test: Payment Orders, Settlement & Webhook Idempotency
-- =============================================================================
-- Runs inside BEGIN ... ROLLBACK so NO synthetic data ever persists.
-- Verifies:
--   1. All Phase 8 RPCs revoked from PUBLIC, anon, authenticated (service_role only)
--   2. prepare_payment_order_for_booking uses authoritative DB amount and prevents
--      duplicate active orders for the same booking
--   3. record_verified_payment rejects mismatched amounts
--   4. record_verified_payment settles order + booking payment_status='paid'
--      idempotently WITHOUT assigning doctor queue serial_no
--   5. record_payment_failure cannot downgrade an already-paid order
--   6. process_payment_webhook_event deduplicates duplicate event IDs
--   7. record_payment_refund updates order + booking payment_status accurately
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_branch_id uuid;
  v_spec_id uuid;
  v_doc_id uuid;
  v_session_id uuid;
  v_booking_res jsonb;
  v_appt_ref text;
  v_appt_row public.doctor_appointments;
  v_prep1 jsonb;
  v_prep2 jsonb;
  v_order_id uuid;
  v_settle1 jsonb;
  v_settle2 jsonb;
  v_fail jsonb;
  v_wh1 jsonb;
  v_wh2 jsonb;
  v_refund jsonb;
  v_blocked boolean;
BEGIN
  -- 1. Verify privilege hardening
  IF has_function_privilege('anon', 'public.prepare_payment_order_for_booking(text,text,public.payment_provider,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.prepare_payment_order_for_booking(text,text,public.payment_provider,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.record_verified_payment(public.payment_provider,text,text,numeric,text,jsonb)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.record_verified_payment(public.payment_provider,text,text,numeric,text,jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.process_payment_webhook_event(public.payment_provider,text,text,text,text,numeric,text,text,jsonb)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.process_payment_webhook_event(public.payment_provider,text,text,text,text,numeric,text,text,jsonb)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.record_payment_refund(uuid,numeric,text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.record_payment_refund(uuid,numeric,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL: Phase 8 RPC accessible to anon or authenticated!';
  END IF;
  RAISE NOTICE 'PASS 1: All Phase 8 payment RPCs restricted to service_role only';

  -- Ephemeral fixture setup
  INSERT INTO public.branches (name, code, city, is_active, is_published)
  VALUES ('P8 Test Branch', 'P8B', 'Kolkata', true, true)
  RETURNING id INTO v_branch_id;

  INSERT INTO public.specialities (name, is_active, is_published)
  VALUES ('P8 Test Spec', true, true)
  RETURNING id INTO v_spec_id;

  INSERT INTO public.doctors (full_name, speciality_id, consultation_fee_inr, is_active, is_published)
  VALUES ('Dr. Phase Eight', v_spec_id, 750.00, true, true)
  RETURNING id INTO v_doc_id;

  INSERT INTO public.doctor_branch_assignments (doctor_id, branch_id, is_active)
  VALUES (v_doc_id, v_branch_id, true);

  INSERT INTO public.doctor_sessions (doctor_id, branch_id, session_date, start_time, max_bookings, status)
  VALUES (v_doc_id, v_branch_id, (timezone('Asia/Kolkata', now()))::date + 5, '17:00', 5, 'scheduled')
  RETURNING id INTO v_session_id;

  v_booking_res := public.create_guest_doctor_booking(
    gen_random_uuid(), v_session_id, 'Payment Test Patient', '9876543210'
  );
  v_appt_ref := v_booking_res->>'appointment_ref';

  -- 2. Prepare order twice -> reuses same active order with authoritative fee 750.00
  v_prep1 := public.prepare_payment_order_for_booking('doctor', v_appt_ref, 'razorpay', 'idem-p8-001');
  v_prep2 := public.prepare_payment_order_for_booking('doctor', v_appt_ref, 'razorpay', 'idem-p8-002');
  IF (v_prep1->>'payment_order_id') <> (v_prep2->>'payment_order_id') THEN
    RAISE EXCEPTION 'FAIL: duplicate active payment order created!';
  END IF;
  IF (v_prep1->>'amount')::numeric <> 750.00 THEN
    RAISE EXCEPTION 'FAIL: expected authoritative amount 750.00, got %', v_prep1->>'amount';
  END IF;
  v_order_id := (v_prep1->>'payment_order_id')::uuid;
  PERFORM public.attach_gateway_order_id(v_order_id, 'order_test_p8_001');
  RAISE NOTICE 'PASS 2: Authoritative DB amount (750.00) and active order deduplication verified';

  -- 3. Mismatched amount MUST be rejected
  v_blocked := false;
  BEGIN
    PERFORM public.record_verified_payment('razorpay', 'order_test_p8_001', 'pay_tampered', 100.00, 'upi');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL: mismatched payment amount was accepted!';
  END IF;
  RAISE NOTICE 'PASS 3: Tampered/mismatched payment amount rejected';

  -- 4. Verified settlement + idempotent replay + NO serial_no assigned online
  v_settle1 := public.record_verified_payment('razorpay', 'order_test_p8_001', 'pay_test_p8_001', 750.00, 'upi');
  v_settle2 := public.record_verified_payment('razorpay', 'order_test_p8_001', 'pay_test_p8_001', 750.00, 'upi');
  IF (v_settle1->>'status') <> 'paid' OR (v_settle2->>'idempotent_replay')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL: settlement or idempotent replay check failed';
  END IF;
  SELECT * INTO v_appt_row FROM public.doctor_appointments WHERE appointment_ref = v_appt_ref;
  IF v_appt_row.payment_status <> 'paid' OR v_appt_row.serial_no IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL: expected payment_status=paid and serial_no=NULL, got % / %', v_appt_row.payment_status, v_appt_row.serial_no;
  END IF;
  RAISE NOTICE 'PASS 4: Atomic settlement marks paid idempotently without assigning serial_no';

  -- 5. Late failure event MUST NOT downgrade paid order
  v_fail := public.record_payment_failure('razorpay', 'order_test_p8_001', 'pay_late_fail', 'timeout');
  IF (v_fail->>'reason') <> 'already_settled' THEN
    RAISE EXCEPTION 'FAIL: expected already_settled ignore, got %', v_fail;
  END IF;
  RAISE NOTICE 'PASS 5: Late failure event cannot downgrade paid order';

  -- 6. Webhook event deduplication
  v_wh1 := public.process_payment_webhook_event(
    'razorpay', 'evt_p8_001', 'payment.captured', 'order_test_p8_001', 'pay_test_p8_001', 750.00, 'upi'
  );
  v_wh2 := public.process_payment_webhook_event(
    'razorpay', 'evt_p8_001', 'payment.captured', 'order_test_p8_001', 'pay_test_p8_001', 750.00, 'upi'
  );
  IF (v_wh1->>'status') <> 'processed' OR (v_wh2->>'status') <> 'duplicate' THEN
    RAISE EXCEPTION 'FAIL: webhook deduplication failed (% / %)', v_wh1, v_wh2;
  END IF;
  RAISE NOTICE 'PASS 6: Webhook event deduplication verified';

  -- 7. Refund recording updates order & booking payment_status
  v_refund := public.record_payment_refund(v_order_id, 750.00, 'Patient requested cancellation', 'rfnd_p8_001');
  SELECT * INTO v_appt_row FROM public.doctor_appointments WHERE appointment_ref = v_appt_ref;
  IF (v_refund->>'status') <> 'refunded' OR v_appt_row.payment_status <> 'refunded' THEN
    RAISE EXCEPTION 'FAIL: refund state mismatch';
  END IF;
  RAISE NOTICE 'PASS 7: Refund recording updated order and booking payment_status';
END $$;

ROLLBACK;
