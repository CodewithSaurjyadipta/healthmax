import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: "none" | "sm" | "md" | "lg";
  interactive?: boolean;
}

const PADDING_CLASSES = {
  none: "",
  sm: "p-4",
  md: "p-5 md:p-6",
  lg: "p-6 md:p-8",
};

export function Card({
  children,
  padding = "md",
  interactive = false,
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "bg-surface-lowest border border-outline-variant rounded-[8px]",
        PADDING_CLASSES[padding],
        interactive &&
          "transition-colors duration-120 ease-out hover:border-outline",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
