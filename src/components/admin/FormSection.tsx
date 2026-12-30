import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";

export interface FormSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function FormSection({
  title,
  description,
  children,
}: FormSectionProps) {
  return (
    <fieldset className="space-y-3 border-t border-outline-variant pt-4 first:border-t-0 first:pt-0">
      <div className="space-y-0.5">
        <legend className="font-display text-[14px] font-semibold text-primary-container">
          {title}
        </legend>
        {description ? (
          <p className="text-[12px] text-on-surface-variant">{description}</p>
        ) : null}
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export interface FormActionsProps {
  submitLabel: string;
  cancelLabel?: string;
  isSubmitting?: boolean;
  onCancel: () => void;
}

export function FormActions({
  submitLabel,
  cancelLabel = "Cancel",
  isSubmitting = false,
  onCancel,
}: FormActionsProps) {
  return (
    <div className="mt-5 flex items-center justify-end gap-2 border-t border-outline-variant pt-4">
      <Button variant="outline" size="sm" onClick={onCancel} disabled={isSubmitting}>
        {cancelLabel}
      </Button>
      <Button type="submit" size="sm" disabled={isSubmitting}>
        {isSubmitting ? "Saving..." : submitLabel}
      </Button>
    </div>
  );
}

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-outline-variant pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-0.5">
        <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-primary-container">
          {title}
        </h1>
        <p className="text-[13px] text-on-surface-variant">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
