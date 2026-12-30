# HEALTH MAX — Diagnostic Booking Security Remediation (Phase 6.1)

## 1. Direct RPC Permission Hardening

Migration [20261227001200_guest_booking_security.sql](file:///Users/saurjyadipta-macbookpro/Programming/Health%20max/supabase/migrations/20261227001200_guest_booking_security.sql) closes direct anonymous and authenticated access:

| Function | Before | After |
|---|---|---|
| `create_guest_diagnostic_booking(...)` | `anon`, `authenticated` | `service_role` **only** |
| `create_guest_diagnostic_booking_v2(...)` | *(new)* | `service_role` **only** |
| `check_and_increment_booking_rate_limit(...)` | *(new)* | `service_role` **only** |

The frontend **never** calls `supabase.rpc("create_guest_diagnostic_booking*", ...)`. The sole public entry point is the Supabase Edge Function `create-guest-diagnostic-booking`.

## 2. Edge Function Flow (`supabase/functions/create-guest-diagnostic-booking/index.ts`)

1. Validates HTTP method (`POST` / `OPTIONS` CORS preflight) and allowed origin.
2. Enforces `16 KiB` body size limit and strict server-side payload validation.
3. Verifies **Cloudflare Turnstile** token server-side via `https://challenges.cloudflare.com/turnstile/v0/siteverify` (rejecting missing/invalid/expired/replayed tokens and mismatched hostnames).
4. Applies persistent, privacy-preserving PostgreSQL **rate limiting** using keyed SHA-256 hashes (never storing raw IPs or raw phones):
   - Default IP limit: `20` requests / `600s` (accommodates shared hospital/family networks).
   - Default phone limit: `5` requests / `600s`.
   - Returns HTTP `429` without creating a booking or consuming slot capacity.
5. Invokes `create_guest_diagnostic_booking_v2` using `SUPABASE_SERVICE_ROLE_KEY`.
6. Returns only the minimized confirmation JSON (`booking_ref`, `status`, `payment_status = 'pay_at_centre'`, masked phone, items, server-calculated INR total).

## 3. Persistent Idempotency

- Table: `public.guest_booking_idempotency` (RLS enabled, `service_role` only).
- Advisory lock `pg_advisory_xact_lock(hashtext('hm_idem:' || key))` serializes concurrent duplicate submissions.
- Canonical SHA-256 `request_hash` over normalized payload fields:
  - Same key + same payload → returns original saved `response_payload` without incrementing slot capacity again.
  - Same key + different payload → rejected (`22023`).
- Frontend stores **only** the random UUID idempotency key in `sessionStorage` (no patient PII stored), preserving it across timeouts/retries and regenerating only when the booking payload changes or completes.

## 4. Environment & Secrets

### Frontend (Cloudflare Pages / `.env.local`)
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (local test key: `1x00000000000000000000AA`)

### Supabase Edge Function Secrets (NEVER in `NEXT_PUBLIC_*`)
- `TURNSTILE_SECRET_KEY` (local test key: `1x0000000000000000000000000000000AA`)
- `TURNSTILE_EXPECTED_HOSTNAME` *(production domain)*
- `ALLOWED_ORIGINS` *(comma-separated allowed HTTPS origins)*
- `RATE_LIMIT_SALT` *(random high-entropy production secret)*
- `BOOKING_RATE_LIMIT_IP`, `BOOKING_RATE_LIMIT_PHONE`, `BOOKING_RATE_LIMIT_WINDOW_SECS`
