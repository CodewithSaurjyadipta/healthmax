-- =============================================================================
-- 0004: Scheduling (Doctor Schedules, Leaves, Exceptions, Holds & Lab Slots)
-- =============================================================================

CREATE TYPE public.collection_mode AS ENUM ('centre_visit', 'home_collection');

-- Weekly recurring doctor schedule (day_of_week: 0 = Sunday .. 6 = Saturday)
CREATE TABLE public.doctor_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.doctors (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  slot_duration_minutes integer NOT NULL DEFAULT 15 CHECK (slot_duration_minutes BETWEEN 5 AND 120),
  buffer_minutes integer NOT NULL DEFAULT 0 CHECK (buffer_minutes BETWEEN 0 AND 60),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (end_time > start_time),
  UNIQUE (doctor_id, branch_id, day_of_week, start_time)
);

CREATE INDEX idx_doctor_schedules_lookup
  ON public.doctor_schedules (doctor_id, branch_id, day_of_week)
  WHERE is_active = true;

CREATE TRIGGER trg_doctor_schedules_updated_at
  BEFORE UPDATE ON public.doctor_schedules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Doctor leave ranges (branch_id NULL = all branches)
CREATE TABLE public.doctor_leaves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.doctors (id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches (id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (ends_at > starts_at)
);

CREATE INDEX idx_doctor_leaves_lookup
  ON public.doctor_leaves (doctor_id, starts_at, ends_at)
  WHERE status = 'approved';

CREATE TRIGGER trg_doctor_leaves_updated_at
  BEFORE UPDATE ON public.doctor_leaves
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Manual one-off overrides (closed holiday or custom operating hours)
CREATE TABLE public.schedule_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.doctors (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE CASCADE,
  exception_date date NOT NULL,
  is_closed boolean NOT NULL DEFAULT true,
  override_start_time time,
  override_end_time time,
  reason text,
  created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (doctor_id, branch_id, exception_date),
  CHECK (
    (is_closed = true AND override_start_time IS NULL AND override_end_time IS NULL)
    OR (is_closed = false AND override_start_time IS NOT NULL AND override_end_time IS NOT NULL AND override_end_time > override_start_time)
  )
);

-- Temporary exclusive slot holds during doctor checkout
CREATE TABLE public.doctor_slot_holds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.doctors (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE CASCADE,
  held_by_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  slot_range tstzrange GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)')) STORED,
  expires_at timestamptz NOT NULL,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (ends_at > starts_at)
);

CREATE INDEX idx_doctor_slot_holds_active
  ON public.doctor_slot_holds (doctor_id, branch_id, expires_at)
  WHERE released_at IS NULL;

-- Configurable-capacity diagnostic sample collection windows
CREATE TABLE public.collection_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES public.branches (id) ON DELETE CASCADE,
  slot_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  collection_mode public.collection_mode NOT NULL DEFAULT 'centre_visit',
  capacity integer NOT NULL CHECK (capacity > 0),
  reserved_count integer NOT NULL DEFAULT 0 CHECK (reserved_count >= 0),
  confirmed_count integer NOT NULL DEFAULT 0 CHECK (confirmed_count >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK (end_time > start_time),
  CHECK (reserved_count + confirmed_count <= capacity),
  UNIQUE (branch_id, slot_date, start_time, collection_mode)
);

CREATE INDEX idx_collection_slots_lookup
  ON public.collection_slots (branch_id, slot_date, collection_mode)
  WHERE is_active = true;

CREATE TRIGGER trg_collection_slots_updated_at
  BEFORE UPDATE ON public.collection_slots
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
