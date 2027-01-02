import Link from "next/link";
import { BrandMark } from "@/components/shared/BrandMark";
import { buildWhatsAppUrl, BUSINESS_CONFIG } from "@/lib/config/business";

export function PublicFooter() {
  return (
    <footer>
      {/* Signature Manipal Hospitals teal top bar */}
      <div className="bg-[#00b7ac] text-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-center gap-x-5 gap-y-1.5 px-4 py-2.5 text-[12px] font-semibold uppercase tracking-[0.05em]">
          <span>HEALTH MAX MAIN CENTRE</span>
          <span aria-hidden="true" className="text-white/50">|</span>
          <span>Math Chowmuhani, Agartala</span>
          <span aria-hidden="true" className="text-white/50">|</span>
          <span>{BUSINESS_CONFIG.hoursPlaceholder}</span>
        </div>
      </div>

      {/* Signature Manipal Hospitals deep charcoal footer */}
      <div className="bg-[#13110c] text-white">
        <div className="mx-auto max-w-[1280px] px-4 md:px-6 py-8 md:py-12">
          <div className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-12 md:gap-8">
            <div className="col-span-2 md:col-span-5 space-y-2.5">
              <div className="inline-flex rounded-[6px] bg-white px-2.5 py-1.5">
                <BrandMark />
              </div>
              <p className="text-[13px] text-[#f4f7fd]/75 leading-relaxed max-w-sm">
                {BUSINESS_CONFIG.primaryBranch.addressLine}
              </p>
              <div className="space-y-1 pt-0.5 text-[12px] font-mono">
                <p className="text-[#f4f7fd]/60 tabular-nums">
                  {BUSINESS_CONFIG.hoursPlaceholder}
                </p>
                <p>
                  <a
                    href={BUSINESS_CONFIG.supportPhoneHref}
                    className="text-white font-semibold hover:text-[#00b7ac] hover:underline tabular-nums"
                  >
                    {BUSINESS_CONFIG.supportPhone}
                  </a>
                </p>
                <p>
                  <a
                    href={`mailto:${BUSINESS_CONFIG.supportEmail}`}
                    className="text-[#f4f7fd]/70 hover:text-white break-all"
                  >
                    {BUSINESS_CONFIG.supportEmail}
                  </a>
                </p>
              </div>
            </div>

            <div className="col-span-1 md:col-span-3 space-y-2.5">
              <p className="font-label text-[13px] font-semibold text-white uppercase tracking-[0.04em]">
                Navigation
              </p>
              <ul className="space-y-1.5 text-[13px] text-[#f4f7fd]/60">
                <li>
                  <Link href="/" className="hover:text-white hover:underline">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/about/" className="hover:text-white hover:underline">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link href="/doctors/" className="hover:text-white hover:underline">
                    Doctors
                  </Link>
                </li>
                <li>
                  <Link href="/blogs/" className="hover:text-white hover:underline">
                    Blogs
                  </Link>
                </li>
                <li>
                  <Link href="/contact/" className="hover:text-white hover:underline">
                    Contact &amp; Map
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-1 md:col-span-4 space-y-2.5">
              <p className="font-label text-[13px] font-semibold text-white uppercase tracking-[0.04em]">
                Services
              </p>
              <ul className="space-y-1.5 text-[13px] text-[#f4f7fd]/60">
                <li>
                  <Link
                    href="/diagnostic-tests/"
                    className="hover:text-white hover:underline"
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
                    className="hover:text-white hover:underline"
                  >
                    Book Test (WhatsApp)
                  </a>
                </li>
                <li>
                  <Link
                    href="/book/doctor/"
                    className="hover:text-white hover:underline"
                  >
                    Doctor Appointment
                  </Link>
                </li>
                <li>
                  <Link
                    href="/reports/"
                    className="hover:text-white hover:underline"
                  >
                    Download Reports
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-7 pt-5 border-t border-white/15 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-[12px] text-[#f4f7fd]/50">
            <p>
              © {new Date().getFullYear()} {BUSINESS_CONFIG.displayName}. All
              rights reserved.
            </p>
            <p>Agartala, Tripura</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
