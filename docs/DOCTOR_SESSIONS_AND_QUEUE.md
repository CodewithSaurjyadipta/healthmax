# HEALTH MAX — Session-Based Doctor Appointments & Clinic Queue Management

## Overview

HEALTH MAX uses a **session-based appointment registration and clinic-managed serial queue** model rather than individual per-patient time slots.

- Doctors conduct consultations during recurring weekly **sessions** (e.g., Thursday 5:00 PM, maximum 25 registrations).
- Multiple patients register for the **same session start time** up to `max_bookings`.
- **Online bookings and clinic walk-ins share the exact same capacity pool.**
- **No serial number is assigned online.** Serial numbers are issued atomically by the clinic administrator at reception **only after both arrival confirmation and verified payment**.

## Database Architecture (`20261227001300_doctor_sessions_and_queue.sql`)

| Entity / Object | Purpose |
|---|---|
| `public.doctor_session_templates` | Recurring weekly schedules (`day_of_week`, `start_time`, `max_bookings`, `effective_from`, `effective_to`, `is_active`). |
| `public.doctor_sessions` | Actual dated consultation sessions (`session_date`, `start_time`, `max_bookings`, `booked_count`, `next_serial_no`, `status`). Unique on `(doctor_id, branch_id, session_date, start_time)`. |
| `public.doctor_appointments` (extended) | Drops legacy exclusive GiST overlap constraint `excl_doctor_overlapping_active_appointments`. Adds `session_id`, `booking_source` (`online` / `walk_in`), `arrived_at`, `serial_no`, `queue_status`, and payment verification audit columns. Partial unique index enforces `(session_id, serial_no) WHERE serial_no IS NOT NULL`. |
| `public.doctor_booking_idempotency` | Persistent idempotency table (`service_role` only via RLS) preventing duplicate online registrations. |

## Security & RPC Privileges

- `create_guest_doctor_booking(...)` — **`service_role` ONLY** (revoked from `PUBLIC`, `anon`, and `authenticated`). Called exclusively by the `create-guest-doctor-booking` Supabase Edge Function after:
  1. Origin & CORS validation
  2. `16 KiB` body size limit
  3. Cloudflare Turnstile server-side verification
  4. Persistent keyed SHA-256 PostgreSQL rate limiting (`429` on excess)
  5. Persistent transactional idempotency (`doctor_booking_idempotency`)
- Admin-only RPCs (require active `admin` role verified via `public.has_role('admin')`):
  - `generate_doctor_sessions(from_date, to_date, doctor_id, branch_id)`
  - `register_walkin_doctor_appointment(...)`
  - `confirm_appointment_arrival(appointment_id)`
  - `verify_appointment_payment(appointment_id, method, reference)`
  - `issue_appointment_serial_number(appointment_id)`
  - `update_appointment_queue_status(appointment_id, new_status, reason)`

## Queue Status Transitions

```
not_arrived       -> awaiting_payment | no_show | cancelled
awaiting_payment  -> no_show | cancelled
(serial issued)   -> waiting (requires arrived_at IS NOT NULL AND payment_status = 'paid')
waiting           -> in_consultation | no_show | cancelled
in_consultation   -> completed
```

Cancelling an active appointment decrements `doctor_sessions.booked_count` atomically inside PostgreSQL so the seat returns to the shared pool.

## Deployment Note

The guest doctor booking route remains `/book/doctor/?doctorId=DOCTOR_UUID` (client-side query parameters) so newly added doctors and consultation sessions are immediately bookable on Cloudflare Pages without requiring a static rebuild.
