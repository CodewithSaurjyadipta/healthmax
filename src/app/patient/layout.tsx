import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShell } from "@/layouts/PortalShell";
import { NO_INDEX_METADATA } from "@/lib/seo/metadata";

export const metadata: Metadata = NO_INDEX_METADATA;

const NAV_ITEMS = [
  { label: "Dashboard", href: "/patient/dashboard/" },
  { label: "Profile", href: "/patient/profile/" },
  { label: "Appointments", href: "/patient/appointments/" },
  { label: "Diagnostic Bookings", href: "/patient/diagnostic-bookings/" },
  { label: "Lab Reports", href: "/patient/reports/" },
  { label: "Payments", href: "/patient/payments/" },
];

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <PortalShell portalLabel="Patient Portal" navItems={NAV_ITEMS}>
      {children}
    </PortalShell>
  );
}
