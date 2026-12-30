-- =============================================================================
-- 0015: Phase 8 — Payment RPCs, Idempotent Orders & Webhook Settlement
-- =============================================================================
-- Extends 0006_payments.sql with:
--   1. Partial unique indexes preventing duplicate active payment orders
--   2. service_role-only atomic RPCs for:
--        - prepare_payment_order_for_booking
--        - attach_gateway_order_id
--        - record_verified_payment (HMAC-verified settlement, amount-checked)
--        - record_payment_failure
--        - process_payment_webhook_event (idempotent webhook log + dispatch)
--        - record_payment_refund
--
-- Keeps operational booking status and payment status separate.
-- Never assigns doctor queue serial_no on online payment (arrival required).
-- =============================================================================

-- 1. Prevent duplicate active ('created' / 'attempted') payment orders per booking
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_payment_order_diagnostic
  ON public.payment_orders (diagnostic_booking_id)
  WHERE diagnostic_booking_id IS NOT NULL AND status IN ('created', 'attempted');

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_payment_order_doctor
  ON public.payment_orders (doctor_appointment_id)
  WHERE doctor_appointment_id IS NOT NULL AND status IN ('created', 'attempted');

-- 2. Prepare or reuse an active payment order strictly from DB booking totals
CREATE OR REPLACE FUNCTION public.prepare_payment_order_for_booking(
  p_booking_type text,
  p_booking_ref text,
  p_provider public.payment_provider,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_ref text := upper(trim(COALESCE(p_booking_ref, '')));
  v_diag public.diagnostic_bookings;
  v_doc public.doctor_appointments;
  v_existing public.payment_orders;
  v_order public.payment_orders;
  v_patient_id uuid;
  v_amount numeric(12, 2);
  v_booking_id uuid;
BEGIN
  IF p_booking_type NOT IN ('diagnostic', 'doctor') THEN
    RAISE EXCEPTION 'Invalid booking type.' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_clean_ref) < 6 THEN
    RAISE EXCEPTION 'Valid booking reference is required.' USING ERRCODE = '22023';
  END IF;

  IF p_idempotency_key IS NULL OR char_length(trim(p_idempotency_key)) < 8 THEN
    RAISE EXCEPTION 'Valid idempotency key is required.' USING ERRCODE = '22023';
  END IF;

  -- Check direct idempotency key reuse first
  SELECT * INTO v_existing
  FROM public.payment_orders
  WHERE idempotency_key = trim(p_idempotency_key);

  IF FOUND THEN
    RETURN jsonb_build_object(
      'payment_order_id', v_existing.id,
      'order_ref', v_existing.order_ref,
      'gateway_order_id', v_existing.gateway_order_id,
      'amount', v_existing.amount,
      'currency', v_existing.currency,
      'status', v_existing.status,
      'provider', v_existing.provider,
      'reused', true
    );
  END IF;

  IF p_booking_type = 'diagnostic' THEN
    SELECT * INTO v_diag
    FROM public.diagnostic_bookings
    WHERE booking_ref = v_clean_ref
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Diagnostic booking not found.' USING ERRCODE = 'P0002';
    END IF;
    IF v_diag.status IN ('cancelled', 'expired') THEN
      RAISE EXCEPTION 'Cannot initiate payment for a cancelled or expired booking.' USING ERRCODE = '23P01';
    END IF;
    IF v_diag.payment_status = 'paid' THEN
      RAISE EXCEPTION 'This booking is already paid.' USING ERRCODE = '23P01';
    END IF;
    IF v_diag.total_amount <= 0 THEN
      RAISE EXCEPTION 'This booking has no payable amount.' USING ERRCODE = '22023';
    END IF;

    v_booking_id := v_diag.id;
    v_patient_id := v_diag.patient_id;
    v_amount := v_diag.total_amount;

    SELECT * INTO v_existing
    FROM public.payment_orders
    WHERE diagnostic_booking_id = v_booking_id
      AND status IN ('created', 'attempted')
    FOR UPDATE;
  ELSE
    SELECT * INTO v_doc
    FROM public.doctor_appointments
    WHERE appointment_ref = v_clean_ref
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Doctor appointment not found.' USING ERRCODE = 'P0002';
    END IF;
    IF v_doc.status IN ('cancelled', 'expired') OR v_doc.queue_status = 'cancelled' THEN
      RAISE EXCEPTION 'Cannot initiate payment for a cancelled appointment.' USING ERRCODE = '23P01';
    END IF;
    IF v_doc.payment_status = 'paid' THEN
      RAISE EXCEPTION 'This appointment is already paid.' USING ERRCODE = '23P01';
    END IF;
    IF v_doc.total_amount <= 0 THEN
      RAISE EXCEPTION 'This appointment has no payable amount.' USING ERRCODE = '22023';
    END IF;

    v_booking_id := v_doc.id;
    v_patient_id := v_doc.patient_id;
    v_amount := v_doc.total_amount;

    SELECT * INTO v_existing
    FROM public.payment_orders
    WHERE doctor_appointment_id = v_booking_id
      AND status IN ('created', 'attempted')
    FOR UPDATE;
  END IF;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'payment_order_id', v_existing.id,
      'order_ref', v_existing.order_ref,
      'gateway_order_id', v_existing.gateway_order_id,
      'amount', v_existing.amount,
      'currency', v_existing.currency,
      'status', v_existing.status,
      'provider', v_existing.provider,
      'reused', true
    );
  END IF;

  INSERT INTO public.payment_orders (
    diagnostic_booking_id,
    doctor_appointment_id,
    patient_id,
    provider,
    amount,
    currency,
    status,
    idempotency_key,
    metadata
  ) VALUES (
    CASE WHEN p_booking_type = 'diagnostic' THEN v_booking_id ELSE NULL END,
    CASE WHEN p_booking_type = 'doctor' THEN v_booking_id ELSE NULL END,
    v_patient_id,
    p_provider,
    v_amount,
    'INR',
    'created',
    trim(p_idempotency_key),
    jsonb_build_object('booking_type', p_booking_type, 'booking_ref', v_clean_ref)
  )
  RETURNING * INTO v_order;

  RETURN jsonb_build_object(
    'payment_order_id', v_order.id,
    'order_ref', v_order.order_ref,
    'gateway_order_id', v_order.gateway_order_id,
    'amount', v_order.amount,
    'currency', v_order.currency,
    'status', v_order.status,
    'provider', v_order.provider,
    'reused', false
  );
END;
$$;

-- 3. Attach external gateway order ID after provider.createOrder()
CREATE OR REPLACE FUNCTION public.attach_gateway_order_id(
  p_payment_order_id uuid,
  p_gateway_order_id text
)
RETURNS public.payment_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.payment_orders;
BEGIN
  UPDATE public.payment_orders
  SET gateway_order_id = trim(p_gateway_order_id),
      status = CASE WHEN status = 'created' THEN 'attempted'::public.payment_order_status ELSE status END
  WHERE id = p_payment_order_id
    AND (gateway_order_id IS NULL OR gateway_order_id = trim(p_gateway_order_id))
  RETURNING * INTO v_order;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment order not found or already linked to a different gateway order.'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN v_order;
END;
$$;

-- 4. Atomic Settlement RPC (HMAC-verified capture; never trusts client amounts)
CREATE OR REPLACE FUNCTION public.record_verified_payment(
  p_provider public.payment_provider,
  p_gateway_order_id text,
  p_gateway_payment_id text,
  p_amount numeric,
  p_method text DEFAULT NULL,
  p_raw_reference jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.payment_orders;
  v_payment public.payments;
  v_existing_payment public.payments;
BEGIN
  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE provider = p_provider
    AND gateway_order_id = trim(p_gateway_order_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment order not found for gateway_order_id %.', p_gateway_order_id
      USING ERRCODE = 'P0002';
  END IF;

  -- Strict authoritative amount match (prevents tampered partial payments)
  IF p_amount IS NOT NULL AND round(p_amount, 2) <> round(v_order.amount, 2) THEN
    RAISE EXCEPTION 'Payment amount mismatch: expected %, received %.', v_order.amount, p_amount
      USING ERRCODE = '22023';
  END IF;

  -- Idempotent settlement check
  SELECT * INTO v_existing_payment
  FROM public.payments
  WHERE provider = p_provider
    AND gateway_payment_id = trim(p_gateway_payment_id);

  IF FOUND AND v_existing_payment.status = 'paid' THEN
    RETURN jsonb_build_object(
      'payment_order_id', v_order.id,
      'order_ref', v_order.order_ref,
      'payment_id', v_existing_payment.id,
      'status', 'paid',
      'idempotent_replay', true
    );
  END IF;

  INSERT INTO public.payments (
    payment_order_id, provider, gateway_payment_id, method,
    amount, currency, status, captured_at, raw_reference
  ) VALUES (
    v_order.id, p_provider, trim(p_gateway_payment_id), NULLIF(trim(COALESCE(p_method, '')), ''),
    v_order.amount, v_order.currency, 'paid', timezone('utc', now()), COALESCE(p_raw_reference, '{}'::jsonb)
  )
  ON CONFLICT (provider, gateway_payment_id) DO UPDATE SET
    status = 'paid',
    method = COALESCE(EXCLUDED.method, public.payments.method),
    captured_at = COALESCE(public.payments.captured_at, timezone('utc', now())),
    failure_reason = NULL,
    raw_reference = COALESCE(EXCLUDED.raw_reference, public.payments.raw_reference)
  RETURNING * INTO v_payment;

  UPDATE public.payment_orders
  SET status = 'paid'
  WHERE id = v_order.id;

  -- Update payment status ONLY (never alters booking/queue status or assigns serial_no)
  IF v_order.diagnostic_booking_id IS NOT NULL THEN
    UPDATE public.diagnostic_bookings
    SET payment_status = 'paid'::public.payment_state
    WHERE id = v_order.diagnostic_booking_id;
  ELSIF v_order.doctor_appointment_id IS NOT NULL THEN
    UPDATE public.doctor_appointments
    SET payment_status = 'paid'::public.payment_state,
        payment_verified_at = COALESCE(payment_verified_at, timezone('utc', now())),
        payment_method = COALESCE(payment_method, 'online'),
        payment_reference = COALESCE(payment_reference, trim(p_gateway_payment_id))
    WHERE id = v_order.doctor_appointment_id;
  END IF;

  INSERT INTO public.audit_logs (action, entity_type, entity_id, details)
  VALUES (
    'online_payment_verified',
    'payment_orders',
    v_order.id::text,
    jsonb_build_object(
      'provider', p_provider,
      'order_ref', v_order.order_ref,
      'gateway_payment_id', trim(p_gateway_payment_id),
      'amount', v_order.amount
    )
  );

  RETURN jsonb_build_object(
    'payment_order_id', v_order.id,
    'order_ref', v_order.order_ref,
    'payment_id', v_payment.id,
    'status', 'paid',
    'idempotent_replay', false
  );
END;
$$;

-- 5. Record Payment Failure (never downgrades an already-paid order)
CREATE OR REPLACE FUNCTION public.record_payment_failure(
  p_provider public.payment_provider,
  p_gateway_order_id text,
  p_gateway_payment_id text DEFAULT NULL,
  p_failure_reason text DEFAULT NULL,
  p_raw_reference jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.payment_orders;
BEGIN
  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE provider = p_provider
    AND gateway_order_id = trim(p_gateway_order_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'ignored', 'reason', 'order_not_found');
  END IF;

  IF v_order.status IN ('paid', 'refunded', 'partially_refunded') THEN
    RETURN jsonb_build_object('status', 'ignored', 'reason', 'already_settled');
  END IF;

  IF p_gateway_payment_id IS NOT NULL AND trim(p_gateway_payment_id) <> '' THEN
    INSERT INTO public.payments (
      payment_order_id, provider, gateway_payment_id, amount, currency,
      status, failure_reason, raw_reference
    ) VALUES (
      v_order.id, p_provider, trim(p_gateway_payment_id), v_order.amount, v_order.currency,
      'failed', p_failure_reason, COALESCE(p_raw_reference, '{}'::jsonb)
    )
    ON CONFLICT (provider, gateway_payment_id) DO UPDATE SET
      status = CASE WHEN public.payments.status = 'paid' THEN public.payments.status ELSE 'failed'::public.payment_order_status END,
      failure_reason = COALESCE(EXCLUDED.failure_reason, public.payments.failure_reason);
  END IF;

  UPDATE public.payment_orders
  SET status = 'failed'
  WHERE id = v_order.id;

  IF v_order.diagnostic_booking_id IS NOT NULL THEN
    UPDATE public.diagnostic_bookings
    SET payment_status = 'failed'::public.payment_state
    WHERE id = v_order.diagnostic_booking_id AND payment_status <> 'paid';
  ELSIF v_order.doctor_appointment_id IS NOT NULL THEN
    UPDATE public.doctor_appointments
    SET payment_status = 'failed'::public.payment_state
    WHERE id = v_order.doctor_appointment_id AND payment_status <> 'paid';
  END IF;

  RETURN jsonb_build_object('payment_order_id', v_order.id, 'status', 'failed');
END;
$$;

-- 6. Idempotent Webhook Event Processor
CREATE OR REPLACE FUNCTION public.process_payment_webhook_event(
  p_provider public.payment_provider,
  p_gateway_event_id text,
  p_event_type text,
  p_gateway_order_id text,
  p_gateway_payment_id text DEFAULT NULL,
  p_amount numeric DEFAULT NULL,
  p_method text DEFAULT NULL,
  p_failure_reason text DEFAULT NULL,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_event_id uuid;
  v_order_id uuid;
  v_outcome jsonb := jsonb_build_object('status', 'ignored');
BEGIN
  SELECT id INTO v_order_id
  FROM public.payment_orders
  WHERE provider = p_provider
    AND gateway_order_id = trim(COALESCE(p_gateway_order_id, ''));

  INSERT INTO public.payment_events (
    payment_order_id, provider, gateway_event_id, event_type,
    signature_verified, payload
  ) VALUES (
    v_order_id, p_provider, trim(p_gateway_event_id), trim(p_event_type),
    true, COALESCE(p_payload, '{}'::jsonb)
  )
  ON CONFLICT (provider, gateway_event_id) DO NOTHING
  RETURNING id INTO v_event_id;

  IF v_event_id IS NULL THEN
    RETURN jsonb_build_object('status', 'duplicate', 'event_id', p_gateway_event_id);
  END IF;

  IF p_event_type IN ('payment.captured', 'order.paid') AND p_gateway_payment_id IS NOT NULL THEN
    v_outcome := public.record_verified_payment(
      p_provider, p_gateway_order_id, p_gateway_payment_id, p_amount, p_method, p_payload
    );
  ELSIF p_event_type = 'payment.failed' THEN
    v_outcome := public.record_payment_failure(
      p_provider, p_gateway_order_id, p_gateway_payment_id, p_failure_reason, p_payload
    );
  END IF;

  UPDATE public.payment_events
  SET processed_at = timezone('utc', now())
  WHERE id = v_event_id;

  RETURN jsonb_build_object('status', 'processed', 'outcome', v_outcome);
END;
$$;

-- 7. Record Refund (service_role only, invoked after gateway refund API)
CREATE OR REPLACE FUNCTION public.record_payment_refund(
  p_payment_order_id uuid,
  p_refund_amount numeric,
  p_reason text DEFAULT NULL,
  p_gateway_refund_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.payment_orders;
  v_new_status public.payment_order_status;
  v_new_state public.payment_state;
BEGIN
  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE id = p_payment_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment order not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.status NOT IN ('paid', 'partially_refunded') THEN
    RAISE EXCEPTION 'Only paid orders can be refunded.' USING ERRCODE = '22023';
  END IF;

  IF p_refund_amount <= 0 OR p_refund_amount > v_order.amount THEN
    RAISE EXCEPTION 'Invalid refund amount.' USING ERRCODE = '22023';
  END IF;

  IF round(p_refund_amount, 2) = round(v_order.amount, 2) THEN
    v_new_status := 'refunded';
    v_new_state := 'refunded';
  ELSE
    v_new_status := 'partially_refunded';
    v_new_state := 'partially_refunded';
  END IF;

  UPDATE public.payment_orders
  SET status = v_new_status,
      metadata = metadata || jsonb_build_object(
        'last_refund_amount', p_refund_amount,
        'last_refund_reason', p_reason,
        'last_gateway_refund_id', p_gateway_refund_id,
        'refunded_at', timezone('utc', now())
      )
  WHERE id = v_order.id;

  IF v_order.diagnostic_booking_id IS NOT NULL THEN
    UPDATE public.diagnostic_bookings
    SET payment_status = v_new_state
    WHERE id = v_order.diagnostic_booking_id;
  ELSIF v_order.doctor_appointment_id IS NOT NULL THEN
    UPDATE public.doctor_appointments
    SET payment_status = v_new_state
    WHERE id = v_order.doctor_appointment_id;
  END IF;

  INSERT INTO public.audit_logs (action, entity_type, entity_id, details)
  VALUES (
    'payment_refund_recorded',
    'payment_orders',
    v_order.id::text,
    jsonb_build_object(
      'order_ref', v_order.order_ref,
      'refund_amount', p_refund_amount,
      'status', v_new_status,
      'gateway_refund_id', p_gateway_refund_id,
      'reason', p_reason
    )
  );

  RETURN jsonb_build_object('payment_order_id', v_order.id, 'status', v_new_status);
END;
$$;

-- 8. Restrict ALL Phase 8 settlement/payment RPCs strictly to service_role
REVOKE ALL ON FUNCTION public.prepare_payment_order_for_booking(text, text, public.payment_provider, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.attach_gateway_order_id(uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_verified_payment(public.payment_provider, text, text, numeric, text, jsonb)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_payment_failure(public.payment_provider, text, text, text, jsonb)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.process_payment_webhook_event(public.payment_provider, text, text, text, text, numeric, text, text, jsonb)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_payment_refund(uuid, numeric, text, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.prepare_payment_order_for_booking(text, text, public.payment_provider, text)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.attach_gateway_order_id(uuid, text)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.record_verified_payment(public.payment_provider, text, text, numeric, text, jsonb)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.record_payment_failure(public.payment_provider, text, text, text, jsonb)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.process_payment_webhook_event(public.payment_provider, text, text, text, text, numeric, text, text, jsonb)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.record_payment_refund(uuid, numeric, text, text)
  TO service_role;
