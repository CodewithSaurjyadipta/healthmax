-- =============================================================================
-- 0010: Public Contact Inquiries (INSERT-only for anon/authenticated)
-- =============================================================================

CREATE TABLE public.contact_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  phone text NOT NULL CHECK (char_length(trim(phone)) BETWEEN 7 AND 25),
  email text,
  message text NOT NULL CHECK (char_length(trim(message)) BETWEEN 5 AND 2000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_contact_inquiries_status ON public.contact_inquiries (status, created_at DESC);

CREATE TRIGGER trg_contact_inquiries_updated_at
  BEFORE UPDATE ON public.contact_inquiries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;

-- Public visitors can submit an inquiry, never read/modify inquiries
CREATE POLICY contact_inquiries_public_insert ON public.contact_inquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'new');

-- Only authorized admin/receptionist staff can view or manage inquiries
CREATE POLICY contact_inquiries_admin_all ON public.contact_inquiries
  FOR ALL TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

CREATE POLICY contact_inquiries_reception_select ON public.contact_inquiries
  FOR SELECT TO authenticated
  USING (public.has_role('receptionist'));

CREATE POLICY contact_inquiries_reception_update ON public.contact_inquiries
  FOR UPDATE TO authenticated
  USING (public.has_role('receptionist'))
  WITH CHECK (public.has_role('receptionist'));
