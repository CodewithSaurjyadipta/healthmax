# HEALTH MAX — Database Architecture

Single source of truth: **Supabase PostgreSQL 17** (local Docker stack for dev, `API_URL: http://127.0.0.1:54331`, `DB_URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres`).

- **Primary Keys:** UUID (`gen_random_uuid()`).
- **Timestamps:** `timestamptz` stored in UTC.
- **Business Timezone:** `Asia/Kolkata` (configurable per branch via `branches.timezone`).
- **Currency:** `INR` (stored as `numeric(12,2)` with `>= 0` checks).
- **Schema Strategy:** Version-controlled SQL migrations in `supabase/migrations/`.

---

## Entity Relationship Diagram

```mermaid
erDiagram
  profiles ||--o{ user_roles : has
  profiles ||--o| patients : links_optional_auth
  profiles ||--o| staff_profiles : extends
  profiles ||--o| doctors : optional_auth_link

  patients ||--o{ patient_contacts : has
  patients ||--o{ doctor_appointments : books
  patients ||--o{ diagnostic_bookings : books

  branches ||--o{ branch_services : offers
  branches ||--o{ doctor_branch_assignments : hosts
  branches ||--o{ collection_slots : configures
  branches ||--o{ staff_profiles : primary_branch

  specialities ||--o{ doctors : categorizes
  doctors ||--o{ doctor_branch_assignments : assigned_to
  doctors ||--o{ doctor_schedules : works
  doctors ||--o{ doctor_leaves : takes
  doctors ||--o{ schedule_exceptions : overrides
  doctors ||--o{ doctor_slot_holds : holds
  doctors ||--o{ doctor_appointments : conducts

  diagnostic_categories ||--o{ diagnostic_tests : groups
  diagnostic_tests ||--o{ package_items : included_in
  health_packages ||--o{ package_items : contains

  collection_slots ||--o{ diagnostic_bookings : allocates
  diagnostic_bookings ||--o{ diagnostic_booking_items : line_items
  diagnostic_bookings ||--o{ lab_samples : tracks
  diagnostic_bookings ||--o{ reports : generates
  lab_samples ||--o| reports : produces
  stored_files ||--o{ reports : backs

  payment_orders ||--o{ payments : records
  payment_orders ||--o{ payment_events : logs
  diagnostic_bookings ||--o{ payment_orders : billed_by
  doctor_appointments ||--o{ payment_orders : billed_by
```

---

## Table Inventory (30 Core Tables)

### 1. Identity & Access (`0001_core_identity.sql`)
- `profiles` — Internal profile linked 1:1 to `auth.users(id)`. Includes `full_name`, `phone`, `email`, `is_active` (deactivation immediately revokes RLS access).
- `user_roles` — Role assignments (`admin`, `receptionist`, `doctor`, `lab_staff`, `patient`) with unique `(user_id, role)`. Self-signup assigns `patient` only.
- `patients` — Walk-in or online patient records (`profile_id` nullable so receptionists can register walk-ins without auth accounts and link later via verified RPC). Unique `patient_code`.
- `patient_contacts` — Emergency/secondary contacts per patient.
- `staff_profiles` — Operational staff record (`employee_code`, `designation`, `primary_branch_id`, `is_active`).

### 2. Branches & Doctors (`0002_branches_and_doctors.sql`)
- `branches` — Branch-aware centre records (`code`, `slug`, `name`, `timezone = 'Asia/Kolkata'`, address placeholders, `is_active`, `is_published`).
- `branch_services` — Per-branch service availability (`pathology`, `home_collection`, `doctor_consultation`, etc.).
- `specialities` — Medical specialities (`slug`, `name`, `is_active`, `is_published`).
- `doctors` — Doctor roster (`profile_id` nullable, `speciality_id`, `slug`, `full_name`, `qualifications`, `experience_years`, `biography`, `consultation_fee`, `is_active`, `is_published`). Zero fabricated registration numbers.
- `doctor_branch_assignments` — M:N doctor ↔ branch mapping with optional branch-specific consultation fee override.

### 3. Diagnostics & Packages (`0003_diagnostics_and_packages.sql`)
- `diagnostic_categories` — Grouping categories (`slug`, `name`, `display_order`).
- `diagnostic_tests` — Pathology/diagnostic catalog (`slug`, `code`, `name`, `sample_type`, `fasting_required`, `preparation_instructions`, `report_turnaround_note`, `price_inr`, `home_collection_available`, `is_active`, `is_published`).
- `health_packages` — Preventive checkup packages (`slug`, `code`, `name`, `price_inr`, `compare_at_price_inr`, `is_active`, `is_published`).
- `package_items` — M:N `health_packages` ↔ `diagnostic_tests`.

### 4. Scheduling (`0004_scheduling.sql`)
- `doctor_schedules` — Weekly recurring hours per `(doctor_id, branch_id, day_of_week)` with `start_time`, `end_time`, `slot_duration_minutes`, `buffer_minutes`.
- `doctor_leaves` — Date/timestamp leave ranges preventing new doctor bookings.
- `schedule_exceptions` — One-off overrides (closed holiday or custom hours) for a specific `(doctor_id, branch_id, exception_date)`.
- `doctor_slot_holds` — Short-lived exclusive holds (`expires_at`, `slot_range tstzrange`) preventing races during checkout.
- `collection_slots` — Branch diagnostic collection windows (`slot_date`, `start_time`, `end_time`, `collection_mode`, `capacity`, `reserved_count`, `confirmed_count`).

### 5. Bookings (`0005_bookings.sql`)
- `doctor_appointments` — Exclusive physician consultations (`appointment_ref`, `branch_id`, `doctor_id`, `patient_id`, `starts_at`, `ends_at`, `slot_range tstzrange`, `status`, `payment_status`, `consultation_fee_snapshot`, `discount_amount`, `total_amount`, `currency = 'INR'`). Protected by a PostgreSQL **GiST exclusion constraint** (`btree_gist`) on `(doctor_id, branch_id, slot_range)` for active statuses.
- `diagnostic_bookings` — Multi-test/package bookings (`booking_ref`, `branch_id`, `patient_id`, `collection_slot_id`, `collection_mode`, `status`, `payment_status`, `subtotal_amount`, `discount_amount`, `total_amount`, `currency = 'INR'`).
- `diagnostic_booking_items` — Booking-time price snapshots (`item_type`, `diagnostic_test_id` / `health_package_id`, `item_name_snapshot`, `unit_price_inr`, `quantity`, `discount_amount`, `line_total_inr`).

### 6. Payments (`0006_payments.sql`)
- `payment_orders` — Provider-agnostic payment order (`provider`: `razorpay` | `cashfree` | `manual`, `gateway_order_id`, `amount`, `currency = 'INR'`, `status`, `idempotency_key`). Linked to **either** `diagnostic_booking_id` OR `doctor_appointment_id` (CHECK constraint).
- `payments` — Captured/failed/refunded payment transactions (`gateway_payment_id` unique per provider).
- `payment_events` — Idempotent webhook event log (`(provider, gateway_event_id)` unique constraint).

### 7. Reports, Storage & Lab (`0007_reports_and_lab.sql`)
- `lab_samples` — Specimen lifecycle (`sample_code`, `status`: `awaiting_collection` → `collected` → `received` → `processing` → `completed` / `rejected`, `collected_by`, `processed_by`).
- `stored_files` — Metadata for private Storage objects (`bucket_id = 'diagnostic-reports'`, `object_path`, `mime_type`, `size_bytes`, `sha256_checksum`).
- `reports` — Diagnostic report workflow (`report_ref`, `status`: `pending` → `uploaded` → `under_review` → `approved` → `released` / `rejected`, `reviewed_by`, `approved_by`, `released_at`).
- `notification_outbox` — Channel-agnostic outbox (`in_app`, `email`, `sms`, `whatsapp`, `delivery_status`, `attempts`).
- `audit_logs` — Append-only security & operational audit log (report downloads, role assignments, booking mutations, payment events).

---

## Migration Workflow

```bash
# Apply all migrations + synthetic seed.sql to local Docker DB (destructive locally only!)
npx supabase db reset

# Regenerate strict TypeScript database types
npm run supabase:types
```

Never run `db reset` against a hosted production project.
