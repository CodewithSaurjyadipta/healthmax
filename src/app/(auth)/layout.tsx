import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import { NO_INDEX_METADATA } from "@/lib/seo/metadata";

export const metadata: Metadata = NO_INDEX_METADATA;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b border-outline-variant bg-surface-lowest">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-4 md:px-6 text-[13px]">
          <Link
            href="/"
            className="font-label font-medium text-on-surface-variant hover:text-primary-container"
          >
            ← Back to Public Website
          </Link>
          <span className="font-mono text-on-surface-variant tabular-nums">
            {BUSINESS_CONFIG.supportPhone}
          </span>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        {children}
      </main>
      <footer className="border-t border-outline-variant bg-surface-lowest py-4 text-center text-[12px] text-on-surface-variant">
        {BUSINESS_CONFIG.displayName} · Secure Account Access
      </footer>
    </div>
  );
}
