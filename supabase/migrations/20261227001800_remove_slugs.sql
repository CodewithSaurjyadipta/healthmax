-- =============================================================================
-- 0018: Remove slug columns system-wide (UUID-based routing & zero-slug schema)
-- =============================================================================
-- Eliminates slug columns from all catalogue and directory tables so records
-- are identified cleanly by UUID and displayed by human-readable name.
-- =============================================================================

ALTER TABLE public.branches DROP COLUMN IF EXISTS slug;
ALTER TABLE public.specialities DROP COLUMN IF EXISTS slug;
ALTER TABLE public.doctors DROP COLUMN IF EXISTS slug;
ALTER TABLE public.diagnostic_categories DROP COLUMN IF EXISTS slug;
ALTER TABLE public.diagnostic_tests DROP COLUMN IF EXISTS slug;
ALTER TABLE public.health_packages DROP COLUMN IF EXISTS slug;
