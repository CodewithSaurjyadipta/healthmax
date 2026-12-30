-- =============================================================================
-- TEMPORARY LOCAL STITCH PREVIEW DATA (ZERO-SLUG SCHEMA — DO NOT RUN IN PROD)
-- =============================================================================

INSERT INTO public.branches (id, code, name, address_line, city, state, pin_code, phone, email, timezone, is_active, is_published, is_verified)
VALUES (
  '11111111-1111-1111-1111-111111111101',
  'HM-MAIN',
  'HEALTH MAX Main Centre',
  'Main Road Diagnostic Plaza (Replace with actual address)',
  'Kolkata',
  'West Bengal',
  '700001',
  '+91 00000 00000',
  'care@healthmax.example',
  'Asia/Kolkata',
  true, true, false
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.specialities (id, name, description, display_order, is_active, is_published)
VALUES
  ('22222222-2222-2222-2222-222222222201', 'Pathology & Lab Medicine', 'Diagnostic blood, urine, and preventive laboratory panels.', 1, true, true),
  ('22222222-2222-2222-2222-222222222202', 'Cardiology', 'Preventive heart screening and specialist cardiac consultations.', 2, true, true),
  ('22222222-2222-2222-2222-222222222203', 'Endocrinology', 'Thyroid, diabetes, and metabolic disorder care.', 3, true, true),
  ('22222222-2222-2222-2222-222222222204', 'General Medicine', 'Comprehensive adult primary care and routine health consultations.', 4, true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.doctors (id, speciality_id, full_name, qualifications, experience_years, biography, photo_path, consultation_fee_inr, is_active, is_published, is_verified)
VALUES
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222201', 'Dr. Ananya Roy', 'MBBS, MD (Pathology) — Preview Placeholder', 12, 'Preview doctor profile mirroring Stitch design assets.', '/images/doctors/dr-pathologist.png', 600.00, true, true, false),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222202', 'Dr. Rajesh Sharma', 'MBBS, MD, DM (Cardiology) — Preview Placeholder', 15, 'Preview doctor profile mirroring Stitch design assets.', '/images/doctors/dr-cardiologist.png', 900.00, true, true, false),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222203', 'Dr. Priya Sharma', 'MBBS, MD (Endocrinology) — Preview Placeholder', 11, 'Preview doctor profile mirroring Stitch design assets.', '/images/doctors/dr-endocrinologist.png', 800.00, true, true, false),
  ('33333333-3333-3333-3333-333333333304', '22222222-2222-2222-2222-222222222204', 'Dr. Arjun Sen', 'MBBS, MD, DNB (General Medicine) — Preview Placeholder', 18, 'Preview doctor profile mirroring Stitch design assets.', '/images/doctors/dr-physician.png', 700.00, true, true, false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.doctor_branch_assignments (doctor_id, branch_id, is_active)
VALUES
  ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111101', true),
  ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111101', true),
  ('33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111101', true),
  ('33333333-3333-3333-3333-333333333304', '11111111-1111-1111-1111-111111111101', true)
ON CONFLICT DO NOTHING;

INSERT INTO public.doctor_session_templates (doctor_id, branch_id, day_of_week, start_time, max_bookings, is_active)
VALUES
  ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111101', 1, '10:00', 20, true),
  ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111101', 4, '17:00', 20, true),
  ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111101', 2, '17:30', 25, true),
  ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111101', 5, '17:30', 25, true),
  ('33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111101', 3, '16:00', 20, true),
  ('33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111101', 6, '10:30', 20, true),
  ('33333333-3333-3333-3333-333333333304', '11111111-1111-1111-1111-111111111101', 1, '18:00', 30, true),
  ('33333333-3333-3333-3333-333333333304', '11111111-1111-1111-1111-111111111101', 4, '18:00', 30, true)
ON CONFLICT DO NOTHING;

INSERT INTO public.doctor_sessions (doctor_id, branch_id, template_id, session_date, start_time, max_bookings, status)
SELECT
  t.doctor_id, t.branch_id, t.id, d::date, t.start_time, t.max_bookings, 'scheduled'
FROM public.doctor_session_templates t
CROSS JOIN generate_series(
  (timezone('Asia/Kolkata', now()))::date,
  (timezone('Asia/Kolkata', now()))::date + 14,
  interval '1 day'
) AS d
WHERE EXTRACT(DOW FROM d)::smallint = t.day_of_week
ON CONFLICT DO NOTHING;

INSERT INTO public.diagnostic_categories (id, name, description, display_order, is_active, is_published)
VALUES
  ('44444444-4444-4444-4444-444444444401', 'Blood & Haematology', 'Complete blood counts and routine haematology panels.', 1, true, true),
  ('44444444-4444-4444-4444-444444444402', 'Thyroid & Hormones', 'Thyroid profile and endocrine screening.', 2, true, true),
  ('44444444-4444-4444-4444-444444444403', 'Heart & Metabolic', 'Lipid profile, diabetes, and cardiac risk markers.', 3, true, true),
  ('44444444-4444-4444-4444-444444444404', 'Liver & Kidney Function', 'LFT, KFT, and electrolyte balance tests.', 4, true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.diagnostic_tests (id, category_id, code, name, short_description, sample_type, fasting_required, preparation_instructions, report_turnaround_note, price_inr, is_popular, is_active, is_published)
VALUES
  ('55555555-5555-5555-5555-555555555501', '44444444-4444-4444-4444-444444444401', 'HM-CBC', 'Complete Blood Count (CBC)', 'Evaluates red blood cells, white blood cells, haemoglobin, and platelets.', 'EDTA Whole Blood', false, 'No fasting required.', 'Same day (by evening)', 350.00, true, true, true),
  ('55555555-5555-5555-5555-555555555502', '44444444-4444-4444-4444-444444444402', 'HM-THY', 'Thyroid Profile (Total T3, T4, TSH)', 'Comprehensive screening for thyroid gland function.', 'Serum', false, 'Morning sample recommended.', '24 hours', 650.00, true, true, true),
  ('55555555-5555-5555-5555-555555555503', '44444444-4444-4444-4444-444444444403', 'HM-LIP', 'Lipid Profile', 'Measures total cholesterol, HDL, LDL, VLDL, and triglycerides.', 'Serum', true, '10–12 hours overnight fasting required.', '24 hours', 550.00, true, true, true),
  ('55555555-5555-5555-5555-555555555504', '44444444-4444-4444-4444-444444444403', 'HM-HBA', 'HbA1c (Glycated Haemoglobin)', 'Average blood sugar control over the past 2–3 months.', 'EDTA Whole Blood', false, 'No fasting required.', 'Same day', 500.00, true, true, true),
  ('55555555-5555-5555-5555-555555555505', '44444444-4444-4444-4444-444444444404', 'HM-LFT', 'Liver Function Test (LFT)', 'Checks bilirubin, SGOT, SGPT, alkaline phosphatase, and proteins.', 'Serum', true, '8 hours fasting advised.', '24 hours', 700.00, true, true, true),
  ('55555555-5555-5555-5555-555555555506', '44444444-4444-4444-4444-444444444404', 'HM-KFT', 'Kidney Function Test (KFT)', 'Evaluates urea, creatinine, uric acid, and electrolytes.', 'Serum', false, 'Stay hydrated prior to sample collection.', '24 hours', 700.00, true, true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.health_packages (id, code, name, short_description, preparation_instructions, report_turnaround_note, price_inr, is_featured, is_active, is_published)
VALUES
  ('66666666-6666-6666-6666-666666666601', 'HM-BASIC', 'Basic Preventive Health Checkup', 'Essential blood, sugar, lipid, and thyroid screening panel.', '10–12 hours fasting required.', '24 hours', 1499.00, true, true, true),
  ('66666666-6666-6666-6666-666666666602', 'HM-COMP', 'Comprehensive Full Body Checkup', 'Includes CBC, Thyroid, Lipid, HbA1c, Liver, and Kidney function panels.', '10–12 hours overnight fasting required.', '24–48 hours', 2499.00, true, true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.package_items (package_id, diagnostic_test_id, display_order)
VALUES
  ('66666666-6666-6666-6666-666666666601', '55555555-5555-5555-5555-555555555501', 1),
  ('66666666-6666-6666-6666-666666666601', '55555555-5555-5555-5555-555555555502', 2),
  ('66666666-6666-6666-6666-666666666601', '55555555-5555-5555-5555-555555555503', 3),
  ('66666666-6666-6666-6666-666666666601', '55555555-5555-5555-5555-555555555504', 4),
  ('66666666-6666-6666-6666-666666666602', '55555555-5555-5555-5555-555555555501', 1),
  ('66666666-6666-6666-6666-666666666602', '55555555-5555-5555-5555-555555555502', 2),
  ('66666666-6666-6666-6666-666666666602', '55555555-5555-5555-5555-555555555503', 3),
  ('66666666-6666-6666-6666-666666666602', '55555555-5555-5555-5555-555555555504', 4),
  ('66666666-6666-6666-6666-666666666602', '55555555-5555-5555-5555-555555555505', 5),
  ('66666666-6666-6666-6666-666666666602', '55555555-5555-5555-5555-555555555506', 6)
ON CONFLICT DO NOTHING;

INSERT INTO public.collection_slots (branch_id, slot_date, start_time, end_time, collection_mode, capacity, is_active)
SELECT
  '11111111-1111-1111-1111-111111111101'::uuid,
  d::date,
  slot.start_t,
  slot.end_t,
  mode.m::public.collection_mode,
  slot.cap,
  true
FROM generate_series(
  (timezone('Asia/Kolkata', now()))::date,
  (timezone('Asia/Kolkata', now()))::date + 7,
  interval '1 day'
) AS d
CROSS JOIN (
  VALUES
    ('07:00'::time, '09:00'::time, 15),
    ('09:00'::time, '11:00'::time, 15),
    ('11:00'::time, '13:00'::time, 10)
) AS slot(start_t, end_t, cap)
CROSS JOIN (VALUES ('centre_visit'), ('home_collection')) AS mode(m)
ON CONFLICT DO NOTHING;
