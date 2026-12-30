import { ModulePlaceholder } from "@/components/shared/ModulePlaceholder";

export default function DoctorDashboardPage() {
  return (
    <ModulePlaceholder
      eyebrow="Doctor Portal"
      title="Doctor Dashboard"
      description="Review your assigned appointments, manage consultation status, and update your schedule or leave."
      phaseBadge="Phase 8"
      notes="Scoped strictly to the authenticated doctor's assigned appointments and schedule."
    />
  );
}
