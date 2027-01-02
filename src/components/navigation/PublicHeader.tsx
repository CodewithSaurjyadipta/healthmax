"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Phone, X } from "lucide-react";
import { useState } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { NavbarSearch } from "@/components/navigation/NavbarSearch";
import { WhatsAppBookingButton } from "@/components/shared/WhatsAppBookingButton";
import { ButtonLink } from "@/components/ui/Button";
import { BUSINESS_CONFIG, PUBLIC_NAV_LINKS } from "@/lib/config/business";
import { cn } from "@/lib/utils/cn";

export function PublicHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface-lowest shadow-[0_2px_10px_rgba(3,78,161,0.06)]">
      <div className="h-1 w-full bg-gradient-to-r from-[#034ea1] via-[#008f86] to-[#00b7ac]" aria-hidden="true" />
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 md:px-6">
        <BrandMark className="hidden lg:inline-flex shrink-0 whitespace-nowrap" />
        <BrandMark compact className="inline-flex lg:hidden shrink-0 whitespace-nowrap" />

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 shrink-0"
        >
          {PUBLIC_NAV_LINKS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href.replace(/\/$/, ""));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "font-label text-[14px] font-medium py-1 border-b-2 transition-colors duration-120 whitespace-nowrap",
                  isActive
                    ? "border-secondary text-primary-container"
                    : "border-transparent text-on-surface-variant hover:text-primary-container",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <NavbarSearch />
          <a
            href={BUSINESS_CONFIG.supportPhoneHref}
            className="inline-flex items-center gap-1.5 font-mono text-[13px] text-primary-container hover:text-secondary tabular-nums whitespace-nowrap"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{BUSINESS_CONFIG.supportPhone.replace(/\s*\(Placeholder\)/i, "")}</span>
          </a>
          <ButtonLink href="/doctors/" size="md" className="whitespace-nowrap">
            Book an Appointment
          </ButtonLink>
        </div>

        <div className="flex lg:hidden items-center gap-2">
          <NavbarSearch />
          <ButtonLink href="/doctors/" size="sm">
            Book Now
          </ButtonLink>
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-outline-variant text-primary-container hover:bg-surface-low"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-outline-variant bg-surface-lowest px-4 py-4 space-y-1"
        >
          {PUBLIC_NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block rounded-[6px] px-3 py-2.5 font-label text-[15px] font-medium text-on-surface hover:bg-surface-low"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-3 mt-3 border-t border-outline-variant flex flex-col gap-2">
            <WhatsAppBookingButton
              message="Hello HEALTH MAX, I would like to book a diagnostic test. Please share pricing and available timing."
              label="Book Test on WhatsApp"
              fullWidth
            />
            <ButtonLink href="/doctors/" variant="outline" fullWidth>
              Find a Doctor
            </ButtonLink>
            <ButtonLink href="/reports/" variant="outline" fullWidth>
              Download Lab Reports
            </ButtonLink>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
