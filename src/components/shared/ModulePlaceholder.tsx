import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/Card";

export interface ModulePlaceholderProps {
  eyebrow: string;
  title: string;
  description: string;
  phaseBadge: string;
  notes: string;
}

export function ModulePlaceholder({
  eyebrow,
  title,
  description,
  phaseBadge,
  notes,
}: ModulePlaceholderProps) {
  return (
    <div>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        phaseBadge={phaseBadge}
      />
      <Card>
        <p className="text-[14px] leading-relaxed text-on-surface-variant">
          {notes}
        </p>
      </Card>
    </div>
  );
}
