-- =============================================================================
-- 0017: Phase 11 — Harden Contact Inquiries (Edge Function Submission Only)
-- =============================================================================
-- Drops the direct anonymous INSERT policy so all public contact inquiries
-- must pass through the Turnstile-protected, rate-limited
-- `submit-contact-inquiry` Supabase Edge Function (service_role insert).
-- =============================================================================

DROP POLICY IF EXISTS contact_inquiries_public_insert ON public.contact_inquiries;
