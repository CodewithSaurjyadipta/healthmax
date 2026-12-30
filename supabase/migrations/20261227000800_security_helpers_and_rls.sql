-- =============================================================================
-- 0008: Security Helpers, Self-Signup Trigger, RLS Policies & Storage Policies
-- =============================================================================

-- Active account helper (deactivated profiles immediately lose access)
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = true
  );
$$;

-- Role check helper
CREATE OR REPLACE FUNCTION public.has_role(_role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = auth.uid()
      AND p.is_active = true
      AND ur.role = _role
  );
$$;

-- Helper: current authenticated user's doctor_id (if linked)
CREATE OR REPLACE FUNCTION public.current_doctor_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT d.id
  FROM public.doctors d
  JOIN public.profiles p ON p.id = d.profile_id
  WHERE d.profile_id = auth.uid()
    AND p.is_active = true
    AND d.is_active = true
  LIMIT 1;
$$;

-- Helper: current authenticated user's patient_id (if linked)
CREATE OR REPLACE FUNCTION public.current_patient_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT pt.id
  FROM public.patients pt
  JOIN public.profiles p ON p.id = pt.profile_id
  WHERE pt.profile_id = auth.uid()
    AND p.is_active = true
    AND pt.is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.is_active_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_role(public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_doctor_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_patient_id() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_active_user() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.has_role(public.app_role) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.current_doctor_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_patient_id() TO authenticated;

-- Auto-provision profile + patient role ONLY on auth.users signup (zero self-elevation)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_full_name text;
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'Patient'), '@', 1)
  );

  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (NEW.id, v_full_name, NEW.email, NEW.phone)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'patient')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- Enable RLS on EVERY public table
-- =============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.specialities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_branch_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostic_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostic_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_slot_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostic_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostic_booking_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stored_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 1. PUBLIC READ-ONLY CATALOGUE POLICIES (published + active only)
-- =============================================================================
CREATE POLICY branches_public_read ON public.branches
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND is_published = true);

CREATE POLICY branch_services_public_read ON public.branch_services
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.branches b
    WHERE b.id = branch_id AND b.is_active = true AND b.is_published = true
  ));

CREATE POLICY specialities_public_read ON public.specialities
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND is_published = true);

CREATE POLICY doctors_public_read ON public.doctors
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND is_published = true);

CREATE POLICY doctor_branch_public_read ON public.doctor_branch_assignments
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND EXISTS (
    SELECT 1 FROM public.doctors d
    WHERE d.id = doctor_id AND d.is_active = true AND d.is_published = true
  ));

CREATE POLICY diagnostic_categories_public_read ON public.diagnostic_categories
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND is_published = true);

CREATE POLICY diagnostic_tests_public_read ON public.diagnostic_tests
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND is_published = true);

CREATE POLICY health_packages_public_read ON public.health_packages
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND is_published = true);

CREATE POLICY package_items_public_read ON public.package_items
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.health_packages hp
    WHERE hp.id = package_id AND hp.is_active = true AND hp.is_published = true
  ));

CREATE POLICY doctor_schedules_public_read ON public.doctor_schedules
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND EXISTS (
    SELECT 1 FROM public.doctors d
    WHERE d.id = doctor_id AND d.is_active = true AND d.is_published = true
  ));

CREATE POLICY collection_slots_public_read ON public.collection_slots
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND slot_date >= (timezone('Asia/Kolkata', now()))::date);

-- =============================================================================
-- 2. ADMIN FULL MANAGEMENT POLICIES
-- =============================================================================
CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY user_roles_admin_select ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role('admin'));
CREATE POLICY patients_admin_all ON public.patients
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY patient_contacts_admin_all ON public.patient_contacts
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY staff_profiles_admin_all ON public.staff_profiles
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY branches_admin_all ON public.branches
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY branch_services_admin_all ON public.branch_services
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY specialities_admin_all ON public.specialities
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY doctors_admin_all ON public.doctors
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY doctor_branch_admin_all ON public.doctor_branch_assignments
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY diagnostic_categories_admin_all ON public.diagnostic_categories
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY diagnostic_tests_admin_all ON public.diagnostic_tests
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY health_packages_admin_all ON public.health_packages
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY package_items_admin_all ON public.package_items
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY doctor_schedules_admin_all ON public.doctor_schedules
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY doctor_leaves_admin_all ON public.doctor_leaves
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY schedule_exceptions_admin_all ON public.schedule_exceptions
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY doctor_slot_holds_admin_all ON public.doctor_slot_holds
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY collection_slots_admin_all ON public.collection_slots
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY doctor_appointments_admin_all ON public.doctor_appointments
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY diagnostic_bookings_admin_all ON public.diagnostic_bookings
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY diagnostic_booking_items_admin_all ON public.diagnostic_booking_items
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY payment_orders_admin_all ON public.payment_orders
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY payments_admin_all ON public.payments
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY payment_events_admin_select ON public.payment_events
  FOR SELECT TO authenticated USING (public.has_role('admin'));
CREATE POLICY lab_samples_admin_all ON public.lab_samples
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY stored_files_admin_all ON public.stored_files
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY reports_admin_all ON public.reports
  FOR ALL TO authenticated USING (public.has_role('admin')) WITH CHECK (public.has_role('admin'));
CREATE POLICY notification_outbox_admin_select ON public.notification_outbox
  FOR SELECT TO authenticated USING (public.has_role('admin'));
CREATE POLICY audit_logs_admin_select ON public.audit_logs
  FOR SELECT TO authenticated USING (public.has_role('admin'));

-- =============================================================================
-- 3. SELF & PATIENT POLICIES
-- =============================================================================
CREATE POLICY profiles_self_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() AND is_active = true);

CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND is_active = true)
  WITH CHECK (id = auth.uid() AND is_active = true);

CREATE POLICY user_roles_self_select ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_active_user());

CREATE POLICY patients_self_select ON public.patients
  FOR SELECT TO authenticated
  USING (profile_id = auth.uid() AND public.is_active_user());

CREATE POLICY patients_self_update ON public.patients
  FOR UPDATE TO authenticated
  USING (profile_id = auth.uid() AND public.is_active_user())
  WITH CHECK (profile_id = auth.uid() AND public.is_active_user());

CREATE POLICY patient_contacts_self_all ON public.patient_contacts
  FOR ALL TO authenticated
  USING (patient_id = public.current_patient_id())
  WITH CHECK (patient_id = public.current_patient_id());

CREATE POLICY doctor_appointments_patient_select ON public.doctor_appointments
  FOR SELECT TO authenticated
  USING (patient_id = public.current_patient_id());

CREATE POLICY diagnostic_bookings_patient_select ON public.diagnostic_bookings
  FOR SELECT TO authenticated
  USING (patient_id = public.current_patient_id());

CREATE POLICY diagnostic_booking_items_patient_select ON public.diagnostic_booking_items
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.diagnostic_bookings db
    WHERE db.id = diagnostic_booking_id
      AND db.patient_id = public.current_patient_id()
  ));

CREATE POLICY payment_orders_patient_select ON public.payment_orders
  FOR SELECT TO authenticated
  USING (patient_id = public.current_patient_id());

CREATE POLICY payments_patient_select ON public.payments
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.payment_orders po
    WHERE po.id = payment_order_id
      AND po.patient_id = public.current_patient_id()
  ));

-- Patients may ONLY read RELEASED reports belonging to their own linked patient record
CREATE POLICY reports_patient_select_released ON public.reports
  FOR SELECT TO authenticated
  USING (
    patient_id = public.current_patient_id()
    AND status = 'released'
  );

CREATE POLICY stored_files_patient_select_released ON public.stored_files
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.reports r
    WHERE r.stored_file_id = id
      AND r.patient_id = public.current_patient_id()
      AND r.status = 'released'
  ));

CREATE POLICY notifications_self_select ON public.notification_outbox
  FOR SELECT TO authenticated
  USING (
    recipient_profile_id = auth.uid()
    AND channel = 'in_app'
    AND public.is_active_user()
  );

-- =============================================================================
-- 4. RECEPTIONIST POLICIES
-- =============================================================================
CREATE POLICY patients_reception_all ON public.patients
  FOR SELECT TO authenticated USING (public.has_role('receptionist'));
CREATE POLICY patients_reception_insert ON public.patients
  FOR INSERT TO authenticated WITH CHECK (public.has_role('receptionist'));
CREATE POLICY patients_reception_update ON public.patients
  FOR UPDATE TO authenticated
  USING (public.has_role('receptionist'))
  WITH CHECK (public.has_role('receptionist'));

CREATE POLICY doctor_appointments_reception_select ON public.doctor_appointments
  FOR SELECT TO authenticated USING (public.has_role('receptionist'));
CREATE POLICY doctor_appointments_reception_update ON public.doctor_appointments
  FOR UPDATE TO authenticated
  USING (public.has_role('receptionist'))
  WITH CHECK (public.has_role('receptionist'));

CREATE POLICY diagnostic_bookings_reception_select ON public.diagnostic_bookings
  FOR SELECT TO authenticated USING (public.has_role('receptionist'));
CREATE POLICY diagnostic_bookings_reception_update ON public.diagnostic_bookings
  FOR UPDATE TO authenticated
  USING (public.has_role('receptionist'))
  WITH CHECK (public.has_role('receptionist'));

CREATE POLICY diagnostic_booking_items_reception_select ON public.diagnostic_booking_items
  FOR SELECT TO authenticated USING (public.has_role('receptionist'));

CREATE POLICY payment_orders_reception_select ON public.payment_orders
  FOR SELECT TO authenticated USING (public.has_role('receptionist'));
CREATE POLICY payments_reception_select ON public.payments
  FOR SELECT TO authenticated USING (public.has_role('receptionist'));

-- =============================================================================
-- 5. DOCTOR POLICIES (strictly scoped to own assigned appointments & schedule)
-- =============================================================================
CREATE POLICY doctor_appointments_doctor_select ON public.doctor_appointments
  FOR SELECT TO authenticated
  USING (public.has_role('doctor') AND doctor_id = public.current_doctor_id());

CREATE POLICY doctor_appointments_doctor_update ON public.doctor_appointments
  FOR UPDATE TO authenticated
  USING (public.has_role('doctor') AND doctor_id = public.current_doctor_id())
  WITH CHECK (public.has_role('doctor') AND doctor_id = public.current_doctor_id());

CREATE POLICY patients_doctor_assigned_select ON public.patients
  FOR SELECT TO authenticated
  USING (
    public.has_role('doctor') AND EXISTS (
      SELECT 1 FROM public.doctor_appointments da
      WHERE da.patient_id = id
        AND da.doctor_id = public.current_doctor_id()
    )
  );

CREATE POLICY doctor_schedules_doctor_own ON public.doctor_schedules
  FOR ALL TO authenticated
  USING (public.has_role('doctor') AND doctor_id = public.current_doctor_id())
  WITH CHECK (public.has_role('doctor') AND doctor_id = public.current_doctor_id());

CREATE POLICY doctor_leaves_doctor_own ON public.doctor_leaves
  FOR ALL TO authenticated
  USING (public.has_role('doctor') AND doctor_id = public.current_doctor_id())
  WITH CHECK (public.has_role('doctor') AND doctor_id = public.current_doctor_id());

-- =============================================================================
-- 6. LABORATORY STAFF POLICIES
-- =============================================================================
CREATE POLICY lab_samples_lab_staff_all ON public.lab_samples
  FOR ALL TO authenticated
  USING (public.has_role('lab_staff'))
  WITH CHECK (public.has_role('lab_staff'));

CREATE POLICY diagnostic_bookings_lab_staff_select ON public.diagnostic_bookings
  FOR SELECT TO authenticated USING (public.has_role('lab_staff'));

CREATE POLICY diagnostic_booking_items_lab_staff_select ON public.diagnostic_booking_items
  FOR SELECT TO authenticated USING (public.has_role('lab_staff'));

CREATE POLICY stored_files_lab_staff_all ON public.stored_files
  FOR ALL TO authenticated
  USING (public.has_role('lab_staff'))
  WITH CHECK (public.has_role('lab_staff'));

CREATE POLICY reports_lab_staff_select ON public.reports
  FOR SELECT TO authenticated USING (public.has_role('lab_staff'));
CREATE POLICY reports_lab_staff_insert ON public.reports
  FOR INSERT TO authenticated WITH CHECK (public.has_role('lab_staff'));
CREATE POLICY reports_lab_staff_update ON public.reports
  FOR UPDATE TO authenticated
  USING (public.has_role('lab_staff'))
  WITH CHECK (public.has_role('lab_staff'));

-- =============================================================================
-- 7. PRIVATE STORAGE RLS POLICIES (bucket: diagnostic-reports)
-- =============================================================================
CREATE POLICY storage_reports_staff_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'diagnostic-reports'
    AND (public.has_role('lab_staff') OR public.has_role('admin'))
  );

CREATE POLICY storage_reports_staff_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'diagnostic-reports'
    AND (public.has_role('lab_staff') OR public.has_role('admin'))
  );

CREATE POLICY storage_reports_patient_select_released ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'diagnostic-reports'
    AND EXISTS (
      SELECT 1
      FROM public.stored_files sf
      JOIN public.reports r ON r.stored_file_id = sf.id
      WHERE sf.bucket_id = 'diagnostic-reports'
        AND sf.object_path = name
        AND r.patient_id = public.current_patient_id()
        AND r.status = 'released'
    )
  );
