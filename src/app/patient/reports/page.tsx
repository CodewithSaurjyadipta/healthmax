import { ModulePlaceholder } from "@/components/shared/ModulePlaceholder";

export default function PatientReportsPage() {
  return (
    <ModulePlaceholder
      eyebrow="Patient Records"
      title="Lab Reports"
      description="Access verified pathology and diagnostic reports securely from your authenticated patient account."
      phaseBadge="Phase 9"
      notes="Preserves the Health Max Stitch Lab Report Download visual design behind mandatory Supabase Auth, RLS ownership checks, private Storage, expiring signed PDF URLs, and access audit logging. Unauthenticated lookup by mobile number or Lab ID is disabled."
    />
  );
}
