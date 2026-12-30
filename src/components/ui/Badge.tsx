import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeTone = "neutral" | "primary" | "secondary" | "success" | "warning" | "error";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-surface-low text-on-surface-variant border-outline-variant",
  primary: "bg-primary-container text-on-primary border-primary-container",
  secondary: "bg-[#e6f3f3] text-secondary border-[#9fd0d0]",
  success: "bg-success-container text-success border-[#a8d8c4]",
  warning: "bg-warning-container text-warning border-[#e7c98f]",
  error: "bg-error-container text-[#93000a] border-[#f2b8b5]",
};

export interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = "neutral", className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[4px] border px-2 py-0.5 font-label text-[12px] font-medium leading-4 whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
