-- =============================================================================
-- 0006: Provider-Independent Payment Foundation (Razorpay / Cashfree / Manual)
-- =============================================================================

CREATE TYPE public.payment_provider AS ENUM ('razorpay', 'cashfree', 'manual');

CREATE TYPE public.payment_order_status AS ENUM (
  'created',
  'attempted',
  'paid',
  'failed',
  'cancelled',
  'refund_pending',
  'refunded',
  'partially_refunded'
);

CREATE TABLE public.payment_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref text NOT NULL UNIQUE DEFAULT (
    'HM-PAY-' || to_char(timezone('Asia/Kolkata', now()), 'YYYY') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  ),
  diagnostic_booking_id uuid REFERENCES public.diagnostic_bookings (id) ON DELETE RESTRICT,
  doctor_appointment_id uuid REFERENCES public.doctor_appointments (id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES public.patients (id) ON DELETE RESTRICT,
  provider public.payment_provider NOT NULL,
  gateway_order_id text,
  amount numeric(12, 2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status public.payment_order_status NOT NULL DEFAULT 'created',
  idempotency_key text NOT NULL UNIQUE,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (
    (diagnostic_booking_id IS NOT NULL AND doctor_appointment_id IS NULL)
    OR (diagnostic_booking_id IS NULL AND doctor_appointment_id IS NOT NULL)
  ),
  UNIQUE (provider, gateway_order_id)
);

CREATE INDEX idx_payment_orders_patient ON public.payment_orders (patient_id, created_at DESC);
CREATE INDEX idx_payment_orders_diagnostic_booking ON public.payment_orders (diagnostic_booking_id)
  WHERE diagnostic_booking_id IS NOT NULL;
CREATE INDEX idx_payment_orders_doctor_appointment ON public.payment_orders (doctor_appointment_id)
  WHERE doctor_appointment_id IS NOT NULL;

CREATE TRIGGER trg_payment_orders_updated_at
  BEFORE UPDATE ON public.payment_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id uuid NOT NULL REFERENCES public.payment_orders (id) ON DELETE RESTRICT,
  provider public.payment_provider NOT NULL,
  gateway_payment_id text NOT NULL,
  method text,
  amount numeric(12, 2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status public.payment_order_status NOT NULL,
  captured_at timestamptz,
  failure_reason text,
  raw_reference jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (provider, gateway_payment_id)
);

CREATE INDEX idx_payments_order_id ON public.payments (payment_order_id);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Idempotent webhook event log
CREATE TABLE public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id uuid REFERENCES public.payment_orders (id) ON DELETE SET NULL,
  provider public.payment_provider NOT NULL,
  gateway_event_id text NOT NULL,
  event_type text NOT NULL,
  signature_verified boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed_at timestamptz,
  processing_error text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (provider, gateway_event_id)
);

CREATE INDEX idx_payment_events_order ON public.payment_events (payment_order_id)
  WHERE payment_order_id IS NOT NULL;
