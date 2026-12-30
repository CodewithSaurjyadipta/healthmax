# HEALTH MAX — Database Security & RLS Model

## 1. Roles & Zero Self-Elevation

| Role | Scope |
|---|---|
| `anon` (Public) | `SELECT` published & active catalogue rows only (`branches`, `branch_services`, `specialities`, `doctors`, `doctor_branch_assignments`, `diagnostic_categories`, `diagnostic_tests`, `health_packages`, `package_items`). |
| `patient` | Own `profiles`, own linked `patients` / `patient_contacts`, own `doctor_appointments`, own `diagnostic_bookings` & items, own `payment_orders` / `payments`, own **released** `reports` only. |
| `receptionist` | Register/update walk-in `patients`, manage `diagnostic_bookings` & `doctor_appointments`, check-in patients, view operational `payment_orders` / `payments`. Cannot assign roles or release lab reports. |
| `doctor` | View assigned `doctor_appointments`, read permitted summary of assigned `patients`, manage own `doctor_schedules` & `doctor_leaves`. Cannot access unrelated doctors' appointments. |
| `lab_staff` | View/update `lab_samples` processing statuses, upload `stored_files`, create/update `reports` through review. Cannot alter roles or billing totals. |
| `admin` | Full authorised configuration, staff role assignments (via restricted RPC), read-only `audit_logs`. |

- Self-signup trigger (`handle_new_user`) **always** inserts `profiles` + `user_roles(role = 'patient')`. Users can never insert/update/delete `user_roles` directly.
- Deactivating a profile (`profiles.is_active = false`) immediately causes `public.has_role()` and `public.is_active_user()` to return `false`, revoking RLS access everywhere.

## 2. `SECURITY DEFINER` Rules

Every `SECURITY DEFINER` helper and RPC:
1. Sets `SET search_path = public, pg_temp`.
2. Explicitly checks `auth.uid()` and required role via `public.has_role(...)` / `public.is_active_user()`.
3. Executes `REVOKE ALL ON FUNCTION ... FROM PUBLIC`.
4. Grants `EXECUTE` **only** to `authenticated` (or `service_role` for webhook/internal functions).

## 3. Private Report Storage (`diagnostic-reports`)

- Bucket `diagnostic-reports` is **private** (`public = false`).
- Allowed MIME types: `application/pdf`, `image/png`, `image/jpeg`.
- File size limit: `15 MiB` (`15728640` bytes).
- Object path convention: `<branch_id>/<booking_id>/<report_id>.pdf`.
- Storage RLS policies allow:
  - Upload (`INSERT`) only by active `lab_staff` or `admin`.
  - Read (`SELECT`) only by `lab_staff`, `admin`, or the owning `patient` **strictly when `reports.status = 'released'`** (and in production via short-lived signed URLs issued by an Edge Function that writes to `audit_logs`).
- Unauthenticated access via mobile number or Lab ID is **never** permitted.

## 4. Audit Logging

`audit_logs` is append-only (no `UPDATE`/`DELETE` policies for non-service roles). Security-sensitive operations (role grants/revokes, patient-account linking, report release/access) write audit entries.

## 5. Secrets Hygiene

- Local development uses `http://127.0.0.1:54331` with demo local keys only.
- Production `service_role`, payment secrets, and webhook signing secrets live solely in Supabase Edge Function secrets.
