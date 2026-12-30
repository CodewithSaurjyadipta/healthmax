import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShell } from "@/layouts/PortalShell";
import { NO_INDEX_METADATA } from "@/lib/seo/metadata";

export const metadata: Metadata = NO_INDEX_METADATA;

const NAV_ITEMS = [
  { label: "Dashboard", href: "/reception/dashboard/" },
  { label: "Patients", href: "/reception/patients/" },
  { label: "Bookings", href: "/reception/bookings/" },
  { label: "Check-In", href: "/reception/check-in/" },
];

export default function ReceptionLayout({ children }: { children: ReactNode }) {
  return (
    <PortalShell portalLabel="Reception Desk" navItems={NAV_ITEMS}>
      {children}
    </PortalShell>
  );
}
