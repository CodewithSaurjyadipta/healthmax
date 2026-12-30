import type { ReactNode } from "react";
import { AlertCircle, Inbox } from "lucide-react";
import { Card } from "@/components/ui/Card";

export interface StateViewProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: StateViewProps) {
  return (
    <Card className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[6px] bg-surface-low border border-outline-variant text-on-surface-variant">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="font-display text-[18px] font-semibold text-primary-container">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-[14px] text-on-surface-variant">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </Card>
  );
}

export function ErrorState({ title, description, action }: StateViewProps) {
  return (
    <Card className="flex flex-col items-center justify-center text-center py-12 px-6 border-[#f2b8b5] bg-error-container/30">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[6px] bg-error-container text-[#93000a]">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="font-display text-[18px] font-semibold text-[#93000a]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-[14px] text-on-surface">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </Card>
  );
}
