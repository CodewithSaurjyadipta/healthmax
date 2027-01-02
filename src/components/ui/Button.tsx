import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-[#034ea1] to-[#00b7ac] text-on-primary border border-transparent hover:from-[#023e82] hover:to-[#008f86] shadow-[0_4px_12px_rgba(3,78,161,0.18)] disabled:bg-none disabled:bg-surface-high disabled:text-on-surface-variant disabled:border-outline-variant",
  secondary:
    "bg-[#034ea1] text-on-primary border border-[#034ea1] hover:bg-[#023e82] hover:border-[#023e82] shadow-[0_4px_12px_rgba(3,78,161,0.16)] disabled:bg-surface-high disabled:text-on-surface-variant disabled:border-outline-variant",
  outline:
    "bg-surface-lowest text-[#034ea1] border border-[#00b7ac] hover:bg-gradient-to-r hover:from-[#034ea1] hover:to-[#00b7ac] hover:text-white hover:border-transparent disabled:text-outline",
  ghost:
    "bg-transparent text-[#034ea1] border border-transparent hover:bg-surface-low disabled:text-outline",
  danger:
    "bg-[#c61c1a] text-on-error border border-[#c61c1a] hover:bg-[#a51613] disabled:bg-surface-high disabled:text-on-surface-variant disabled:border-outline-variant",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-[13px] gap-1.5",
  md: "h-10 px-4 text-[14px] gap-2",
  lg: "h-12 px-6 text-[15px] gap-2",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-[6px] font-label font-medium transition-colors duration-120 ease-out cursor-pointer disabled:cursor-not-allowed whitespace-nowrap",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export interface ButtonLinkProps {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  children,
}: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center justify-center rounded-[6px] font-label font-medium transition-colors duration-120 ease-out whitespace-nowrap",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && "w-full",
        className,
      )}
    >
      {children}
    </Link>
  );
}
