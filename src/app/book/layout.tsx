import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import { NO_INDEX_METADATA } from "@/lib/seo/metadata";

export const metadata: Metadata = NO_INDEX_METADATA;

export default function BookingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b border-outline-variant bg-surface-lowest">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-4 md:px-6 text-[13px]">
          <Link
            href="/"
            className="font-label font-medium text-on-surface-variant hover:text-primary-container"
          >
            ← Back to Home
          </Link>
          <span className="font-display font-semibold text-primary-container">
            {BUSINESS_CONFIG.displayName}
          </span>
          <span className="hidden sm:inline font-mono text-on-surface-variant tabular-nums">
            Help: {BUSINESS_CONFIG.supportPhone}
          </span>
        </div>
      </header>
      <main className="flex-1 px-4 py-8 md:py-12">
        <div className="mx-auto max-w-[840px]">{children}</div>
      </main>
    </div>
  );
}
