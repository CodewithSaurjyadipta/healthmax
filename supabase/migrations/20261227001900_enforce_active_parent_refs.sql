-- =============================================================================
-- 0019: Enforce Active Speciality for Doctors & Active Category for Tests
-- =============================================================================
-- Guarantees at the PostgreSQL layer that:
--   1. A doctor can only be assigned to an existing, active speciality.
--   2. A diagnostic test can only be assigned to an existing, active category.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.enforce_active_doctor_speciality()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.speciality_id IS DISTINCT FROM OLD.speciality_id THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.specialities s
      WHERE s.id = NEW.speciality_id AND s.is_active = true
    ) THEN
      RAISE EXCEPTION 'Cannot assign doctor to an inactive or nonexistent speciality.'
        USING ERRCODE = '23503';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_doctors_active_speciality ON public.doctors;
CREATE TRIGGER trg_doctors_active_speciality
  BEFORE INSERT OR UPDATE OF speciality_id ON public.doctors
  FOR EACH ROW EXECUTE FUNCTION public.enforce_active_doctor_speciality();

CREATE OR REPLACE FUNCTION public.enforce_active_test_category()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.category_id IS DISTINCT FROM OLD.category_id THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.diagnostic_categories c
      WHERE c.id = NEW.category_id AND c.is_active = true
    ) THEN
      RAISE EXCEPTION 'Cannot assign diagnostic test to an inactive or nonexistent category.'
        USING ERRCODE = '23503';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tests_active_category ON public.diagnostic_tests;
CREATE TRIGGER trg_tests_active_category
  BEFORE INSERT OR UPDATE OF category_id ON public.diagnostic_tests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_active_test_category();
