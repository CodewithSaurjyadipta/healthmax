-- =============================================================================
-- 0007: Laboratory Samples, Reports, Private Storage, Notifications & Audit Log
-- =============================================================================

CREATE TYPE public.sample_status AS ENUM (
  'awaiting_collection',
  'collected',
  'received',
  'processing',
  'completed',
  'rejected'
);

CREATE TYPE public.report_status AS ENUM (
  'pending',
  'uploaded',
  'under_review',
  'approved',
  'released',
  'rejected'
);

CREATE TABLE public.lab_samples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_code text NOT NULL UNIQUE DEFAULT (
    'HM-SMP-' || to_char(timezone('Asia/Kolkata', now()), 'YYYY') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  ),
  diagnostic_booking_id uuid NOT NULL REFERENCES public.diagnostic_bookings (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE RESTRICT,
  sample_type text NOT NULL,
  status public.sample_status NOT NULL DEFAULT 'awaiting_collection',
  collected_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  collected_at timestamptz,
  received_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  received_at timestamptz,
  processed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  completed_at timestamptz,
  rejection_reason text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_lab_samples_booking ON public.lab_samples (diagnostic_booking_id);
CREATE INDEX idx_lab_samples_status ON public.lab_samples (branch_id, status);

CREATE TRIGGER trg_lab_samples_updated_at
  BEFORE UPDATE ON public.lab_samples
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Private stored file metadata
CREATE TABLE public.stored_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text NOT NULL DEFAULT 'diagnostic-reports',
  object_path text NOT NULL,
  original_filename text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf', 'image/png', 'image/jpeg')),
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 15728640),
  sha256_checksum text,
  uploaded_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (bucket_id, object_path)
);

-- Diagnostic report lifecycle
CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_ref text NOT NULL UNIQUE DEFAULT (
    'HM-RPT-' || to_char(timezone('Asia/Kolkata', now()), 'YYYY') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  ),
  diagnostic_booking_id uuid NOT NULL REFERENCES public.diagnostic_bookings (id) ON DELETE RESTRICT,
  lab_sample_id uuid REFERENCES public.lab_samples (id) ON DELETE SET NULL,
  patient_id uuid NOT NULL REFERENCES public.patients (id) ON DELETE RESTRICT,
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE RESTRICT,
  stored_file_id uuid REFERENCES public.stored_files (id) ON DELETE SET NULL,
  title text NOT NULL,
  status public.report_status NOT NULL DEFAULT 'pending',
  uploaded_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  uploaded_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  approved_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  approved_at timestamptz,
  released_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (status <> 'released' OR (approved_by IS NOT NULL AND released_at IS NOT NULL))
);

CREATE INDEX idx_reports_patient_status ON public.reports (patient_id, status);
CREATE INDEX idx_reports_booking ON public.reports (diagnostic_booking_id);
CREATE INDEX idx_reports_branch_status ON public.reports (branch_id, status);

CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Transactional notification outbox (no Redis/BullMQ needed)
CREATE TABLE public.notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_profile_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  recipient_contact text,
  channel text NOT NULL CHECK (channel IN ('in_app', 'email', 'sms', 'whatsapp')),
  event_type text NOT NULL,
  subject text,
  body text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error text,
  scheduled_for timestamptz NOT NULL DEFAULT timezone('utc', now()),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_notification_outbox_pending
  ON public.notification_outbox (status, scheduled_for)
  WHERE status = 'pending';

CREATE TRIGGER trg_notification_outbox_updated_at
  BEFORE UPDATE ON public.notification_outbox
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Append-only security & operational audit log
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address inet,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_audit_logs_entity ON public.audit_logs (entity_type, entity_id);
CREATE INDEX idx_audit_logs_actor ON public.audit_logs (actor_user_id, created_at DESC);

-- Private Supabase Storage bucket for diagnostic reports (PDF / PNG / JPEG, max 15 MiB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'diagnostic-reports',
  'diagnostic-reports',
  false,
  15728640,
  ARRAY['application/pdf', 'image/png', 'image/jpeg']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
