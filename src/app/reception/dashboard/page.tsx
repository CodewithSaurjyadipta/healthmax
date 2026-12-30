import { ModulePlaceholder } from "@/components/shared/ModulePlaceholder";

export default function ReceptionDashboardPage() {
  return (
    <ModulePlaceholder
      eyebrow="Reception Desk"
      title="Reception Dashboard"
      description="Register patients, create walk-in bookings, manage check-ins, and reschedule appointments."
      phaseBadge="Phase 5"
      notes="Protected by authenticated receptionist-role RLS policies."
    />
  );
}
