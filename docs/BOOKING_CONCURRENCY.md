# HEALTH MAX — Booking Concurrency & Price Snapshot Design

## 1. Doctor Appointments (Exclusive Slots)

Two active bookings must never overlap for the same `(doctor_id, branch_id)`.

**Layers of defense:**
1. **PostgreSQL GiST Exclusion Constraint (`btree_gist`):**
   ```sql
   EXCLUDE USING gist (
     doctor_id WITH =,
     branch_id WITH =,
     slot_range WITH &&
   ) WHERE (status IN ('pending_payment', 'confirmed', 'checked_in', 'in_consultation'))
   ```
   Enforced unconditionally by the database engine even under simultaneous requests.
2. **Atomic RPC `public.book_doctor_appointment(...)`:**
   - Acquires an advisory transaction lock `pg_advisory_xact_lock(hashtext(doctor_id || branch_id || date))`.
   - Validates doctor & branch assignment are active.
   - Checks `doctor_schedules` (working day & hours in branch timezone `Asia/Kolkata`).
   - Checks `schedule_exceptions` (blocks closed holidays).
   - Checks `doctor_leaves` (blocks overlapping leave).
   - Checks active non-expired `doctor_slot_holds` belonging to another user.
   - Computes `consultation_fee_snapshot` and `total_amount` strictly from DB (`doctor_branch_assignments.consultation_fee_override` or `doctors.consultation_fee`).
   - Inserts `doctor_appointments` row; overlapping attempts return a clean conflict error (`23P01` / custom exception).

## 2. Diagnostic Collection Slots (Configurable Capacity)

Multiple patients can share a collection window up to `collection_slots.capacity`.

**Atomic RPC `public.book_diagnostic_tests(...)`:**
1. Locks the `collection_slots` row with `SELECT ... FOR UPDATE`.
2. Checks `reserved_count + confirmed_count < capacity` and `is_active = true`.
3. Validates all requested `diagnostic_tests` / `health_packages` are active (server-side lookup only — never trusts client prices!).
4. Computes `subtotal_amount`, `discount_amount`, and `total_amount` in `INR` from database rows.
5. Inserts `diagnostic_bookings`, price-snapshotted `diagnostic_booking_items`, and increments `collection_slots.reserved_count` atomically in the same transaction.
6. Cancellation RPC (`cancel_diagnostic_booking`) decrements `reserved_count` or `confirmed_count` safely (`GREATEST(..., 0)`) and prevents double-decrement on already cancelled bookings.

## 3. Payment & Booking Status Separation

- **Booking status** (`doctor_appointments.status`, `diagnostic_bookings.status`): Operational lifecycle (`pending_payment`, `confirmed`, `checked_in`, `in_consultation` / `in_progress`, `completed`, `cancelled`, `no_show`, `expired`).
- **Payment status** (`payment_status`): Financial lifecycle (`unpaid`, `pending`, `paid`, `failed`, `refund_pending`, `refunded`, `partially_refunded`, `pay_at_centre`).
- Late payments arriving after a hold expires must never blindly re-book an unavailable slot — they route to `refund_pending` / resolution.
