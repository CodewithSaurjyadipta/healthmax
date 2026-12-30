import Link from "next/link";
import { BrandMark } from "@/components/shared/BrandMark";
import { buildWhatsAppUrl, BUSINESS_CONFIG } from "@/lib/config/business";

export function PublicFooter() {
  return (
    <footer className="border-t border-outline-variant bg-surface-lowest">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-8 md:py-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-12 md:gap-8">
          <div className="col-span-2 md:col-span-5 space-y-2">
            <BrandMark />
            <p className="text-[13px] text-on-surface-variant leading-relaxed max-w-sm">
              {BUSINESS_CONFIG.primaryBranch.addressLine}
            </p>
            <div className="space-y-1 pt-0.5 text-[12px] font-mono">
              <p className="text-on-surface-variant tabular-nums">
                {BUSINESS_CONFIG.hoursPlaceholder}
              </p>
              <p>
                <a
                  href={BUSINESS_CONFIG.supportPhoneHref}
                  className="text-primary-container hover:underline tabular-nums"
                >
                  {BUSINESS_CONFIG.supportPhone}
                </a>
              </p>
              <p>
                <a
                  href={`mailto:${BUSINESS_CONFIG.supportEmail}`}
                  className="text-on-surface-variant hover:text-primary-container break-all"
                >
                  {BUSINESS_CONFIG.supportEmail}
                </a>
              </p>
            </div>
          </div>

          <div className="col-span-1 md:col-span-3 space-y-2">
            <p className="font-label text-[13px] font-semibold text-primary-container">
              Navigation
            </p>
            <ul className="space-y-1.5 text-[13px] text-on-surface-variant">
              <li>
                <Link href="/" className="hover:text-primary-container">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/about/" className="hover:text-primary-container">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/doctors/" className="hover:text-primary-container">
                  Doctors
                </Link>
              </li>
              <li>
                <Link href="/blogs/" className="hover:text-primary-container">
                  Blogs
                </Link>
              </li>
              <li>
                <Link href="/contact/" className="hover:text-primary-container">
                  Contact &amp; Map
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-span-1 md:col-span-4 space-y-2">
            <p className="font-label text-[13px] font-semibold text-primary-container">
              Services
            </p>
            <ul className="space-y-1.5 text-[13px] text-on-surface-variant">
              <li>
                <Link
                  href="/diagnostic-tests/"
                  className="hover:text-primary-container"
                >
                  Diagnostic Tests
                </Link>
              </li>
              <li>
                <a
                  href={buildWhatsAppUrl(
                    "Hello HEALTH MAX, I would like to book a diagnostic test. Please share pricing and available timing.",
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-primary-container"
                >
                  Book Test (WhatsApp)
                </a>
              </li>
              <li>
                <Link
                  href="/book/doctor/"
                  className="hover:text-primary-container"
                >
                  Doctor Appointment
                </Link>
              </li>
              <li>
                <Link
                  href="/reports/"
                  className="hover:text-primary-container"
                >
                  Download Reports
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-7 pt-5 border-t border-outline-variant flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-[12px] text-on-surface-variant">
          <p>
            © {new Date().getFullYear()} {BUSINESS_CONFIG.displayName}. All
            rights reserved.
          </p>
          <p>Agartala, Tripura</p>
        </div>
      </div>
    </footer>
  );
}
