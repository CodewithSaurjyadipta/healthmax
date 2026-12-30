import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description: string;
  phaseBadge?: string;
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  phaseBadge,
  actions,
}: PageHeaderProps) {
  return (
    <div className="border-b border-outline-variant pb-6 mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="space-y-2 max-w-2xl">
        <div className="flex items-center gap-2.5">
          {eyebrow ? (
            <span className="font-label text-[12px] font-medium uppercase tracking-[0.04em] text-secondary">
              {eyebrow}
            </span>
          ) : null}
          {phaseBadge ? <Badge tone="secondary">{phaseBadge}</Badge> : null}
        </div>
        <h1 className="font-display text-[30px] md:text-[36px] font-semibold leading-[1.18] tracking-[-0.02em] text-primary-container">
          {title}
        </h1>
        <p className="text-[15px] md:text-[16px] leading-relaxed text-on-surface-variant">
          {description}
        </p>
      </div>
      {actions ? <div className="flex flex-wrap gap-2.5">{actions}</div> : null}
    </div>
  );
}
