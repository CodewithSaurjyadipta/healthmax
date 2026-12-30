# HEALTH MAX — Admin-Only Authentication, Provisioning & Hardening

In the initial release, HEALTH MAX has **one login system: Admin Login** (`/login/`, `/forgot-password/`, `/reset-password/`, `/admin/dashboard/`).

- Patients browse services and book tests/appointments as **guests** without accounts.
- Public registration is disabled (`/register/` renders an informational notice only).
- Phase 2 database tables (`user_roles`, `patients`, `staff_profiles`, `doctors`) remain extensible for future multi-role portals.
- Diagnostic reports remain strictly behind the protected Admin portal (never accessible via unauthenticated mobile number, name, or booking reference).

---

## 1. Controlled Initial Administrator Provisioning

Never create a public admin-registration endpoint or shared default password.

### Local Development (Docker Supabase)
1. Create an auth user via Supabase Studio (`http://127.0.0.1:54323` → Authentication → Users → Add User) with a strong unique password and email verified.
2. Assign the `admin` role strictly via local PostgreSQL superuser connection:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   VALUES ('<AUTH_USER_UUID>', 'admin')
   ON CONFLICT (user_id, role) DO NOTHING;
   ```
3. Subsequent administrators can be granted the `admin` role only by an existing active admin via `public.assign_user_role(target_user_id, 'admin')` (audited in `public.audit_logs`).

### Production
- Provision the initial administrator via Supabase Dashboard / trusted server-side admin tooling.
- Enable MFA where appropriate on administrator accounts.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in the browser or Cloudflare Pages frontend env vars.

---

## 2. Auth Redirect URLs

Configure these allowed Redirect URLs in Supabase Auth:
- **Local:** `http://localhost:3000/reset-password/`
- **Staging:** `https://<staging-domain>/reset-password/`
- **Production:** `https://<production-domain>/reset-password/`

---

## 3. Contact Form Production Hardening Plan

The current `public.contact_inquiries` table uses an `INSERT`-only RLS policy for `anon`/`authenticated` (confidentiality preserved; visitors cannot read or edit inquiries). Before public production launch, add spam/abuse hardening:
1. Move inquiry submission behind a **Supabase Edge Function**.
2. Verify a **Cloudflare Turnstile** token server-side (never fake CAPTCHA checks).
3. Enforce IP/phone rate limiting and strict Zod schema validation.
