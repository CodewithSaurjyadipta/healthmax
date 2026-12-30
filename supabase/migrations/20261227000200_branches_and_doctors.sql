-- =============================================================================
-- 0002: Branches, Services, Specialities & Doctors
-- =============================================================================

CREATE TABLE public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  address_line text,
  city text,
  state text,
  pin_code text,
  phone text,
  email text,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  opening_hours_summary text,
  directions_url text,
  is_active boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_branches_updated_at
  BEFORE UPDATE ON public.branches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Link staff_profiles.primary_branch_id -> branches.id
ALTER TABLE public.staff_profiles
  ADD CONSTRAINT fk_staff_profiles_primary_branch
  FOREIGN KEY (primary_branch_id) REFERENCES public.branches (id) ON DELETE SET NULL;

CREATE TABLE public.branch_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE CASCADE,
  service_code text NOT NULL,
  service_name text NOT NULL,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (branch_id, service_code)
);

CREATE INDEX idx_branch_services_branch_id ON public.branch_services (branch_id);

CREATE TABLE public.specialities (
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

CREATE TRIGGER trg_specialities_updated_at
  BEFORE UPDATE ON public.specialities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.doctors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid UNIQUE REFERENCES public.profiles (id) ON DELETE SET NULL,
  speciality_id uuid NOT NULL REFERENCES public.specialities (id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE,
  full_name text NOT NULL,
  qualifications text,
  registration_number text, -- Leave NULL until verified; never fabricate
  experience_years integer CHECK (experience_years IS NULL OR experience_years >= 0),
  biography text,
  photo_path text,
  consultation_fee_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (consultation_fee_inr >= 0),
  default_duration_minutes integer NOT NULL DEFAULT 15 CHECK (default_duration_minutes BETWEEN 5 AND 120),
  is_active boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_doctors_speciality_id ON public.doctors (speciality_id);
CREATE INDEX idx_doctors_published ON public.doctors (is_published, is_active);

CREATE TRIGGER trg_doctors_updated_at
  BEFORE UPDATE ON public.doctors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.doctor_branch_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.doctors (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE CASCADE,
  consultation_fee_override_inr numeric(12, 2) CHECK (
    consultation_fee_override_inr IS NULL OR consultation_fee_override_inr >= 0
  ),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (doctor_id, branch_id)
);

CREATE INDEX idx_doctor_branch_branch ON public.doctor_branch_assignments (branch_id);
CREATE INDEX idx_doctor_branch_doctor ON public.doctor_branch_assignments (doctor_id);
