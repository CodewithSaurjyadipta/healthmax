import { ModulePlaceholder } from "@/components/shared/ModulePlaceholder";

export default function PatientDashboardPage() {
  return (
    <ModulePlaceholder
      eyebrow="Patient Portal"
      title="Patient Dashboard"
      description="Overview of your upcoming appointments, diagnostic bookings, and released reports."
      phaseBadge="Phase 4"
      notes="Protected by Supabase Auth and patient-scoped RLS policies."
    />
  );
}
