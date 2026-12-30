-- =============================================================================
-- HEALTH MAX — Doctor Profile Photos Storage Bucket (Public Read, Admin Write)
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'doctor-photos',
  'doctor-photos',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS doctor_photos_admin_insert ON storage.objects;
CREATE POLICY doctor_photos_admin_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'doctor-photos' AND public.has_role('admin'));

DROP POLICY IF EXISTS doctor_photos_admin_update ON storage.objects;
CREATE POLICY doctor_photos_admin_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'doctor-photos' AND public.has_role('admin'))
  WITH CHECK (bucket_id = 'doctor-photos' AND public.has_role('admin'));

DROP POLICY IF EXISTS doctor_photos_admin_delete ON storage.objects;
CREATE POLICY doctor_photos_admin_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'doctor-photos' AND public.has_role('admin'));
