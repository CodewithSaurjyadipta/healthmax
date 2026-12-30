-- =============================================================================
-- 0014: Phase 7 Security Cleanup — Revoke Legacy Individual-Timeslot Booking RPC
-- =============================================================================
-- Closes the obsolete Phase 2 exclusive-timeslot RPC (book_doctor_appointment)
-- from PUBLIC, anon, and authenticated callers so all new doctor appointments
-- must flow through the session-based RPCs. Preserves historical records.
-- =============================================================================

REVOKE ALL ON FUNCTION public.book_doctor_appointment(
  uuid, uuid, uuid, timestamptz, timestamptz, text, public.payment_state
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.book_doctor_appointment(
  uuid, uuid, uuid, timestamptz, timestamptz, text, public.payment_state
) TO service_role;
