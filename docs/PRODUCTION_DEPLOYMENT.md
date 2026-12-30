# HEALTH MAX — Production Deployment Checklist

## 1. Environment Variables

### Cloudflare Pages (Frontend Build — `NEXT_PUBLIC_*` only)
Never put secrets in Cloudflare Pages `NEXT_PUBLIC_*` variables.
- `NEXT_PUBLIC_SITE_URL` — canonical HTTPS URL (e.g., `https://healthmax.in`)
- `NEXT_PUBLIC_SUPABASE_URL` — `https://<project-ref>.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase publishable/anon key
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` — live Cloudflare Turnstile site key
- `NEXT_PUBLIC_RAZORPAY_KEY_ID` — live Razorpay public Key ID (`rzp_live_...` or `rzp_test_...`)

Build settings on Cloudflare Pages:
- **Build command:** `npx next build`
- **Build output directory:** `out`
- **Production branch:** `main`
- Security headers are deployed automatically from `public/_headers`.

### Supabase Edge Function Secrets (Backend Only)
Set via `npx supabase secrets set`:
```bash
npx supabase secrets set \
  ALLOWED_ORIGINS="https://healthmax.in" \
  TURNSTILE_SECRET_KEY="<turnstile-secret>" \
  TURNSTILE_EXPECTED_HOSTNAME="healthmax.in" \
  RATE_LIMIT_SALT="<random-64-char-secret>" \
  REPORT_OTP_PEPPER="<random-64-char-secret>" \
  PAYMENT_PROVIDER="razorpay" \
  RAZORPAY_KEY_ID="<razorpay-key-id>" \
  RAZORPAY_KEY_SECRET="<razorpay-key-secret>" \
  RAZORPAY_WEBHOOK_SECRET="<razorpay-webhook-secret>" \
  OTP_DELIVERY_WEBHOOK_URL="<email-sms-relay-url>"
```

## 2. Database & Edge Functions Deployment

```bash
# 1. Link to hosted Supabase project
npx supabase link --project-ref <project-ref>

# 2. Push all 17 version-controlled migrations
npx supabase db push

# 3. Deploy all Edge Functions
npx supabase functions deploy create-guest-diagnostic-booking
npx supabase functions deploy create-guest-doctor-booking
npx supabase functions deploy create-payment-order
npx supabase functions deploy verify-payment
npx supabase functions deploy razorpay-webhook
npx supabase functions deploy initiate-refund
npx supabase functions deploy request-report-otp
npx supabase functions deploy verify-report-otp
npx supabase functions deploy submit-contact-inquiry
```

## 3. Razorpay Webhook Configuration
- **Webhook URL:** `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`
- **Secret:** match `RAZORPAY_WEBHOOK_SECRET`
- **Required events:**
  - `payment.captured`
  - `payment.failed`
  - `order.paid`
  - `refund.processed`

## 4. Supabase Auth Configuration
- **Site URL:** `https://healthmax.in`
- **Additional Redirect URLs:** `https://healthmax.in/reset-password/`
- Provision initial administrator account following `docs/ADMIN_PROVISIONING.md`.

## 5. Post-Publish Static Rebuild Workflow
Because public SEO pages (`/doctors/[name]/`, `/diagnostic-tests/[name]/`, `/health-packages/[name]/`) are statically generated at build time:
- Guest booking (`/book/doctor/?doctorId=UUID`, `/book/diagnostic/`) works **immediately** for newly added records without a rebuild.
- New individual SEO detail pages and `sitemap.xml` entries appear after triggering a new Cloudflare Pages deployment.

## 6. Backup & Rollback Procedure
- Enable daily automated PostgreSQL backups / Point-in-Time Recovery (PITR) on hosted Supabase.
- To roll back the frontend, promote the previous deployment in Cloudflare Pages.
- Keep migrations strictly additive; avoid destructive rollbacks on live patient/payment records.
