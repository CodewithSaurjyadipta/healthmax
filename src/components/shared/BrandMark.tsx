import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { BUSINESS_CONFIG } from "@/lib/config/business";

export interface BrandMarkProps {
  compact?: boolean;
  href?: string;
  subtitle?: string;
  className?: string;
}

export function BrandMark({
  compact = false,
  href = "/",
  subtitle,
  className,
}: BrandMarkProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", !href && className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={
          compact
            ? "/images/healthmax-logo-horizontal.png"
            : "/images/healthmax-logo.png"
        }
        alt={`${BUSINESS_CONFIG.brandName} logo`}
        width={compact ? 760 : 569}
        height={compact ? 208 : 439}
        className={cn(
          "w-auto shrink-0 object-contain",
          compact ? "h-9 max-w-[170px]" : "h-10",
        )}
      />
      {subtitle ? (
        <span className="flex flex-col leading-tight border-l border-outline-variant pl-2.5">
          <span className="font-display text-[13px] font-semibold text-primary-container whitespace-nowrap">
            {compact ? BUSINESS_CONFIG.shortName : BUSINESS_CONFIG.brandName}
          </span>
          <span className="font-label text-[11px] font-medium text-secondary whitespace-nowrap">
            {subtitle}
          </span>
        </span>
      ) : null}
    </span>
  );

  return href ? (
    <Link href={href} className={cn("inline-flex items-center", className)}>
      {content}
    </Link>
  ) : (
    content
  );
}
