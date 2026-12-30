import type { Metadata } from "next";
import { DM_Mono, DM_Sans, Hanken_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { BUSINESS_CONFIG } from "@/lib/config/business";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hanken-grotesk",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(BUSINESS_CONFIG.siteUrl),
  title: {
    default: `${BUSINESS_CONFIG.displayName} — Clinical Diagnostics & Doctor Consultations`,
    template: `%s | ${BUSINESS_CONFIG.displayName}`,
  },
  description:
    "Schedule pathology, radiology, and diagnostic tests or book specialist doctor consultations with Health Max Diagnostic Centre.",
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${hankenGrotesk.variable} ${dmMono.variable}`}
    >
      <body>
        <QueryProvider>
          <AuthProvider>{children}</AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
