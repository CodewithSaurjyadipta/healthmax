-- =============================================================================
-- HEALTH MAX — Explicit Data API Grants for Hosted Supabase
-- Required when "Grant API access to new tables automatically" is disabled.
-- All row-level access remains strictly enforced by PostgreSQL RLS policies.
-- =============================================================================

-- Public catalogue read access (RLS filters to is_active = true AND is_published = true)
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON TABLE
  public.branches,
  public.specialities,
  public.doctors,
  public.doctor_branch_assignments,
  public.doctor_session_templates,
  public.doctor_sessions,
  public.diagnostic_categories,
  public.diagnostic_tests,
  public.health_packages,
  public.package_items,
  public.collection_slots
TO anon, authenticated;

-- Authenticated admin portal access (RLS strictly enforces has_role('admin') on mutations/private reads)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
