-- =============================================================================
-- 0003: Diagnostic Catalogue & Preventive Health Packages
-- =============================================================================

CREATE TABLE public.diagnostic_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL UNIQUE,
  description text,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_diagnostic_categories_updated_at
  BEFORE UPDATE ON public.diagnostic_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.diagnostic_tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.diagnostic_categories (id) ON DELETE RESTRICT,
  code text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  short_description text,
  full_description text,
  sample_type text NOT NULL,
  fasting_required boolean NOT NULL DEFAULT false,
  preparation_instructions text,
  report_turnaround_note text,
  home_collection_available boolean NOT NULL DEFAULT false,
  price_inr numeric(12, 2) NOT NULL CHECK (price_inr >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  is_popular boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_diagnostic_tests_category ON public.diagnostic_tests (category_id);
CREATE INDEX idx_diagnostic_tests_published ON public.diagnostic_tests (is_published, is_active);

CREATE TRIGGER trg_diagnostic_tests_updated_at
  BEFORE UPDATE ON public.diagnostic_tests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.health_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  short_description text,
  full_description text,
  preparation_instructions text,
  report_turnaround_note text,
  home_collection_available boolean NOT NULL DEFAULT false,
  price_inr numeric(12, 2) NOT NULL CHECK (price_inr >= 0),
  compare_at_price_inr numeric(12, 2) CHECK (
    compare_at_price_inr IS NULL OR compare_at_price_inr >= price_inr
  ),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  is_featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_health_packages_published ON public.health_packages (is_published, is_active);

CREATE TRIGGER trg_health_packages_updated_at
  BEFORE UPDATE ON public.health_packages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.package_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.health_packages (id) ON DELETE CASCADE,
  diagnostic_test_id uuid NOT NULL REFERENCES public.diagnostic_tests (id) ON DELETE RESTRICT,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (package_id, diagnostic_test_id)
);

CREATE INDEX idx_package_items_package ON public.package_items (package_id);
CREATE INDEX idx_package_items_test ON public.package_items (diagnostic_test_id);
