"use client";

import { MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/config/business";
import { cn } from "@/lib/utils/cn";

export interface WhatsAppBookingButtonProps {
  message: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
  className?: string;
}

export function WhatsAppBookingButton({
  message,
  label = "Book on WhatsApp",
  size = "md",
  fullWidth = false,
  className,
}: WhatsAppBookingButtonProps) {
  const href = buildWhatsAppUrl(message);

  const sizeClass =
    size === "sm"
      ? "h-9 px-3.5 text-[13px]"
      : size === "lg"
        ? "h-12 px-6 text-[15px]"
        : "h-11 px-5 text-[14px]";

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[6px] font-label font-medium whitespace-nowrap transition-colors",
        "bg-[#15803d] text-white hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d]",
        sizeClass,
        fullWidth && "w-full",
        className,
      )}
    >
      <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}
