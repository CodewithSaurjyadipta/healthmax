-- =============================================================================
-- HEALTH MAX — Simple Phone-Linked Lab Reports (Upload OR Google Drive Link)
-- NOTE: For hobby/demo use. Before handling real patient medical data in
-- production, gate report retrieval behind verified OTP authentication.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.patient_report_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_phone text NOT NULL,
  phone_normalized text GENERATED ALWAYS AS (right(regexp_replace(patient_phone, '\D', '', 'g'), 10)) STORED,
  patient_name text,
  title text NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('upload', 'gdrive')),
  external_url text,
  storage_path text,
  file_name text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT chk_report_link_source CHECK (
    (source_type = 'gdrive' AND external_url IS NOT NULL AND external_url ~* '^https?://')
    OR (source_type = 'upload' AND storage_path IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_patient_report_links_phone
  ON public.patient_report_links (phone_normalized, created_at DESC);

ALTER TABLE public.patient_report_links ENABLE ROW LEVEL SECURITY;

-- Admin has full control
DROP POLICY IF EXISTS patient_report_links_admin_all ON public.patient_report_links;
CREATE POLICY patient_report_links_admin_all
  ON public.patient_report_links
  FOR ALL
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

-- Exact 10-digit phone lookup RPC (no SELECT * table exposure to anonymous callers)
CREATE OR REPLACE FUNCTION public.lookup_patient_report_links(p_phone text)
RETURNS TABLE (
  id uuid,
  title text,
  patient_name text,
  source_type text,
  external_url text,
  storage_path text,
  file_name text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_norm text := right(regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g'), 10);
BEGIN
  IF char_length(v_norm) <> 10 THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    r.title,
    r.patient_name,
    r.source_type,
    r.external_url,
    r.storage_path,
    r.file_name,
    r.created_at
  FROM public.patient_report_links r
  WHERE r.phone_normalized = v_norm
  ORDER BY r.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.lookup_patient_report_links(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_patient_report_links(text) TO anon, authenticated, service_role;

-- Storage bucket for direct admin-uploaded PDF/image reports (random UUID paths, admin write only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'report-uploads',
  'report-uploads',
  true,
  15728640,
  ARRAY['application/pdf', 'image/png', 'image/jpeg']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS report_uploads_admin_insert ON storage.objects;
CREATE POLICY report_uploads_admin_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'report-uploads' AND public.has_role('admin'));

DROP POLICY IF EXISTS report_uploads_admin_delete ON storage.objects;
CREATE POLICY report_uploads_admin_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'report-uploads' AND public.has_role('admin'));
