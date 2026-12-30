import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PortalShell } from "@/layouts/PortalShell";
import { NO_INDEX_METADATA } from "@/lib/seo/metadata";

export const metadata: Metadata = NO_INDEX_METADATA;

const NAV_ITEMS = [
  { label: "Dashboard", href: "/lab/dashboard/" },
  { label: "Sample Queue", href: "/lab/samples/" },
  { label: "Processing", href: "/lab/processing/" },
  { label: "Reports", href: "/lab/reports/" },
];

export default function LabLayout({ children }: { children: ReactNode }) {
  return (
    <PortalShell portalLabel="Laboratory Portal" navItems={NAV_ITEMS}>
      {children}
    </PortalShell>
  );
}
