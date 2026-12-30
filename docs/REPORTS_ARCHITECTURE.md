# HEALTH MAX — Reports Upload & Secure Patient Access Architecture

## Security Model

- **Admin-Only Login Preserved:** No patient login accounts are required.
- **Private Storage Only:** All reports reside in the private `diagnostic-reports` bucket (`15 MiB` max; PDF, PNG, JPEG only). Public URLs are never generated.
- **Released-Only Gate:** Only reports explicitly approved and set to `status = 'released'` by an active administrator can be retrieved by guests.
- **Two-Factor Guest Retrieval:** Booking reference alone never returns metadata or files. Patients must verify **Booking Reference + Registered Phone/Email → 6-Digit OTP** (hashed with `REPORT_OTP_PEPPER`, 10-minute expiry, max 5 failed attempts, Turnstile-protected, IP + booking rate limited).
- **Short-Lived Signed URLs:** Verified OTP responses generate signed Storage URLs valid for `300` seconds (`5` minutes).

## Workflow

1. **Admin (`/admin/reports/`):**
   - Progress lab samples (`awaiting_collection` → `collected` → `received` → `processing` → `completed`).
   - Upload PDF/PNG/JPEG directly to private `diagnostic-reports/{booking_id}/{uuid}.{ext}` and register metadata via `admin_register_report_file`.
   - Preview via short-lived signed URL.
   - Explicitly **Approve & Release** (`admin_transition_report_status`) or **Revoke / Reject**.
   - Inspect audit trail (upload, approval, release, revocation, patient downloads).
2. **Patient (`/reports/`):**
   - Excluded from `sitemap.xml` and marked `noindex`.
   - Step 1: Enter booking reference + registered phone/email + Turnstile challenge → calls `request-report-otp`.
   - Step 2: Enter 6-digit OTP → calls `verify-report-otp`.
   - Step 3: Download released reports via 5-minute signed URLs.

## Local Dev OTP Inspection (Mailpit)

Local Supabase runs Mailpit at `http://127.0.0.1:54324`. Set `LOCAL_MAILPIT_HTTP_URL` in Edge Function secrets when testing local email OTP delivery, or configure `OTP_DELIVERY_WEBHOOK_URL` for production email/SMS relay.
