-- =============================================================================
-- 0005: Doctor Appointments, Diagnostic Bookings & Price Snapshots
-- =============================================================================

CREATE TYPE public.appointment_status AS ENUM (
  'pending_payment',
  'confirmed',
  'checked_in',
  'in_consultation',
  'completed',
  'cancelled',
  'no_show',
  'expired'
);

CREATE TYPE public.diagnostic_booking_status AS ENUM (
  'pending_payment',
  'confirmed',
  'checked_in',
  'in_progress',
  'completed',
  'cancelled',
  'no_show',
  'expired'
);

CREATE TYPE public.payment_state AS ENUM (
  'unpaid',
  'pending',
  'paid',
  'failed',
  'refund_pending',
  'refunded',
  'partially_refunded',
  'pay_at_centre'
);

-- Doctor Appointments (protected by GiST exclusion constraint for exclusive slots)
CREATE TABLE public.doctor_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_ref text NOT NULL UNIQUE DEFAULT (
    'HM-DOC-' || to_char(timezone('Asia/Kolkata', now()), 'YYYY') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  ),
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE RESTRICT,
  doctor_id uuid NOT NULL REFERENCES public.doctors (id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES public.patients (id) ON DELETE RESTRICT,
  booked_by_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  slot_range tstzrange GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)')) STORED,
  status public.appointment_status NOT NULL DEFAULT 'confirmed',
  payment_status public.payment_state NOT NULL DEFAULT 'pay_at_centre',
  consultation_fee_snapshot numeric(12, 2) NOT NULL CHECK (consultation_fee_snapshot >= 0),
  discount_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount numeric(12, 2) NOT NULL CHECK (total_amount >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  hold_expires_at timestamptz,
  chief_complaint text,
  cancellation_reason text,
  cancelled_at timestamptz,
  checked_in_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (ends_at > starts_at),
  CONSTRAINT excl_doctor_overlapping_active_appointments EXCLUDE USING gist (
    doctor_id WITH =,
    branch_id WITH =,
    slot_range WITH &&
  ) WHERE (status IN ('pending_payment', 'confirmed', 'checked_in', 'in_consultation'))
);

CREATE INDEX idx_doctor_appointments_doctor ON public.doctor_appointments (doctor_id, starts_at);
CREATE INDEX idx_doctor_appointments_patient ON public.doctor_appointments (patient_id, starts_at);
CREATE INDEX idx_doctor_appointments_branch ON public.doctor_appointments (branch_id, starts_at);

CREATE TRIGGER trg_doctor_appointments_updated_at
  BEFORE UPDATE ON public.doctor_appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Diagnostic Bookings (multi-test/package, capacity-checked via collection_slots)
CREATE TABLE public.diagnostic_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref text NOT NULL UNIQUE DEFAULT (
    'HM-LAB-' || to_char(timezone('Asia/Kolkata', now()), 'YYYY') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  ),
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES public.patients (id) ON DELETE RESTRICT,
  collection_slot_id uuid NOT NULL REFERENCES public.collection_slots (id) ON DELETE RESTRICT,
  collection_mode public.collection_mode NOT NULL DEFAULT 'centre_visit',
  home_collection_address text,
  booked_by_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  status public.diagnostic_booking_status NOT NULL DEFAULT 'confirmed',
  payment_status public.payment_state NOT NULL DEFAULT 'pay_at_centre',
  subtotal_amount numeric(12, 2) NOT NULL CHECK (subtotal_amount >= 0),
  discount_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount numeric(12, 2) NOT NULL CHECK (total_amount >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  hold_expires_at timestamptz,
  notes text,
  cancellation_reason text,
  cancelled_at timestamptz,
  checked_in_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_diagnostic_bookings_patient ON public.diagnostic_bookings (patient_id, created_at DESC);
CREATE INDEX idx_diagnostic_bookings_slot ON public.diagnostic_bookings (collection_slot_id);
CREATE INDEX idx_diagnostic_bookings_branch ON public.diagnostic_bookings (branch_id, created_at DESC);

CREATE TRIGGER trg_diagnostic_bookings_updated_at
  BEFORE UPDATE ON public.diagnostic_bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Booking-time price snapshots for tests and health packages
CREATE TABLE public.diagnostic_booking_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  diagnostic_booking_id uuid NOT NULL REFERENCES public.diagnostic_bookings (id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('diagnostic_test', 'health_package')),
  diagnostic_test_id uuid REFERENCES public.diagnostic_tests (id) ON DELETE RESTRICT,
  health_package_id uuid REFERENCES public.health_packages (id) ON DELETE RESTRICT,
  item_name_snapshot text NOT NULL,
  item_code_snapshot text NOT NULL,
  unit_price_inr numeric(12, 2) NOT NULL CHECK (unit_price_inr >= 0),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  discount_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  line_total_inr numeric(12, 2) NOT NULL CHECK (line_total_inr >= 0),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (
    (item_type = 'diagnostic_test' AND diagnostic_test_id IS NOT NULL AND health_package_id IS NULL)
    OR (item_type = 'health_package' AND health_package_id IS NOT NULL AND diagnostic_test_id IS NULL)
  )
);

CREATE INDEX idx_diagnostic_booking_items_booking ON public.diagnostic_booking_items (diagnostic_booking_id);
