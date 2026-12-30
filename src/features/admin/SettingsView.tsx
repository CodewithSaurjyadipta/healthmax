"use client";

import { AdminPageHeader } from "@/components/admin/FormSection";
import { Card } from "@/components/ui/Card";
import { BUSINESS_CONFIG } from "@/lib/config/business";

export function SettingsView() {
  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Settings"
        description="System configuration, static-export rebuild behavior, and local SEO readiness."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="space-y-3">
          <h2 className="font-display text-[16px] font-semibold text-primary-container">
            Static Export Rebuild Note
          </h2>
          <p className="text-[13px] leading-relaxed text-on-surface-variant">
            Public listing and detail pages read directly from Supabase so
            newly published doctors and diagnostic tests appear immediately
            without rebuilding Cloudflare Pages. Never expose a deploy hook URL
            in the browser.
          </p>
        </Card>

        <Card className="space-y-2 text-[13px]">
          <h2 className="font-display text-[16px] font-semibold text-primary-container">
            Active Business Configuration
          </h2>
          <p>
            <span className="text-on-surface-variant">Brand:</span>{" "}
            <span className="font-medium text-primary-container">{BUSINESS_CONFIG.brandName}</span>
          </p>
          <p>
            <span className="text-on-surface-variant">Canonical URL:</span>{" "}
            <span className="font-mono text-[12px]">{BUSINESS_CONFIG.canonicalProductionOrigin}</span>
          </p>
          <p>
            <span className="text-on-surface-variant">Timezone:</span>{" "}
            <span className="font-mono text-[12px]">Asia/Kolkata</span>
          </p>
        </Card>
      </div>
    </div>
  );
}
