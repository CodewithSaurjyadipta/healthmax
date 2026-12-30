import { ModulePlaceholder } from "@/components/shared/ModulePlaceholder";

export default function LabDashboardPage() {
  return (
    <ModulePlaceholder
      eyebrow="Laboratory Portal"
      title="Laboratory Dashboard"
      description="Track sample collection queues, laboratory processing statuses, and report uploads for review."
      phaseBadge="Phase 8–9"
      notes="Scoped strictly to authorized laboratory staff workflows. Reports are released only after authorized approval."
    />
  );
}
