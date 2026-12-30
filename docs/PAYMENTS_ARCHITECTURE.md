# HEALTH MAX — Payments Architecture (Razorpay Sandbox, Cashfree-Ready)

## Overview

Online payments are implemented with a **provider-independent adapter interface** running entirely inside **Supabase Edge Functions** (compatible with Next.js static export on Cloudflare Pages Free).

- **Initial provider:** Razorpay (Sandbox/Test Mode).
- **Alternative provider:** Cashfree Payments (clean stub in `supabase/functions/_shared/payments/cashfree.ts`).
- **Dual mode:** Patients may **Pay Online** or **Pay at Centre** seamlessly.
- **Queue separation:** Online payment marks `payment_status = 'paid'` on the booking record only. For doctor appointments, **clinic reception still confirms arrival before issuing a queue serial number**.

## Edge Functions

| Function | Purpose |
|---|---|
| `create-payment-order` | Validates origin/body/IP rate limit, calls `prepare_payment_order_for_booking` (authoritative DB INR amount, no browser price trust), calls `provider.createOrder()`, attaches `gateway_order_id`. |
| `verify-payment` | Verifies HMAC-SHA256 checkout signature (`razorpay_order_id|razorpay_payment_id`) using constant-time comparison, then calls `record_verified_payment` (`service_role`). |
| `razorpay-webhook` | Verifies `x-razorpay-signature` over raw request body using `RAZORPAY_WEBHOOK_SECRET`, then calls `process_payment_webhook_event` (deduplicated via `UNIQUE (provider, gateway_event_id)`). |

## Database RPCs (`20261227001500_payment_rpcs_and_hardening.sql`)

All settlement RPCs are **`service_role` ONLY** (revoked from `PUBLIC`, `anon`, and `authenticated`):
- `prepare_payment_order_for_booking`
- `attach_gateway_order_id`
- `record_verified_payment`
- `record_payment_failure`
- `process_payment_webhook_event`
- `record_payment_refund`

Partial unique indexes prevent duplicate active (`created`/`attempted`) payment orders per booking.

## Environment Variables & Secrets

- **Frontend (public only):** `NEXT_PUBLIC_RAZORPAY_KEY_ID`
- **Edge Function secrets (never `NEXT_PUBLIC_`):**
  - `PAYMENT_PROVIDER=razorpay`
  - `RAZORPAY_KEY_ID`
  - `RAZORPAY_KEY_SECRET`
  - `RAZORPAY_WEBHOOK_SECRET`
  - `SUPABASE_SERVICE_ROLE_KEY`

## Switching to Cashfree Later

Implement `CashfreeProvider` in `supabase/functions/_shared/payments/cashfree.ts`, configure `CASHFREE_APP_ID` / `CASHFREE_SECRET_KEY` / `CASHFREE_WEBHOOK_SECRET`, and set `PAYMENT_PROVIDER=cashfree` — zero booking or admin schema changes required.
