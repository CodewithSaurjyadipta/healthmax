import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShell } from "@/layouts/PortalShell";
import { NO_INDEX_METADATA } from "@/lib/seo/metadata";

export const metadata: Metadata = NO_INDEX_METADATA;

const NAV_ITEMS = [
  { label: "Dashboard", href: "/doctor/dashboard/" },
  { label: "Appointments", href: "/doctor/appointments/" },
  { label: "Schedule", href: "/doctor/schedule/" },
  { label: "Leave", href: "/doctor/leave/" },
];

export default function DoctorLayout({ children }: { children: ReactNode }) {
  return (
    <PortalShell portalLabel="Doctor Portal" navItems={NAV_ITEMS}>
      {children}
    </PortalShell>
  );
}
